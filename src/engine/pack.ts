import { mineTemplates } from "./templates";
import type { Ranking, Span, Telemetry } from "./types";
import { splitWindows } from "./windows";
import { buildTraceTrees, componentOf, type TraceNode } from "./traces";
export interface PackedItem {
  id: string;
  component: string;
  text: string;
  tokens: number;
  usefulness: number;
  type: string;
}
export interface EvidenceBundle {
  items: PackedItem[];
  tokens: number;
  budgetTokens: number;
  text: string;
}
// Deliberately approximate: no provider tokenizer or network request.
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);
export interface ComparisonItem {
  component: string;
  text: string;
  type: "template" | "span";
}
export interface ComparisonBundle {
  items: ComparisonItem[];
  text: string;
  tokens: number;
}
function bundle(items: ComparisonItem[]): ComparisonBundle {
  const text = items.map((i) => i.text).join("\n");
  return { items, text, tokens: estimateTokens(text) };
}
export function comparisonBundles(t: Telemetry, budget = 1200) {
  const incident = splitWindows(t).incident;
  const raw = [
    ...incident.logs
      .filter((l) => l.severity !== "INFO")
      .map((l) => ({
        ts: l.ts,
        error: l.severity === "ERROR",
        component: l.service,
        text: JSON.stringify(l),
        type: "template" as const,
      })),
    ...incident.spans
      .filter((s) => s.status === "error")
      .map((s) => ({
        ts: s.start,
        error: true,
        component: componentOf(s),
        text: JSON.stringify(s),
        type: "span" as const,
      })),
  ].sort(
    (a, b) =>
      Date.parse(a.ts) - Date.parse(b.ts) || a.text.localeCompare(b.text),
  );
  const rawDump = bundle(raw);
  const templates: ComparisonItem[] = [];
  for (const component of [
    ...new Set(incident.logs.map((l) => l.service)),
  ].sort()) {
    for (const g of mineTemplates(
      incident.logs.filter(
        (l) => l.service === component && l.severity !== "INFO",
      ),
    ))
      templates.push({
        component,
        type: "template",
        text: JSON.stringify({
          component,
          template: g.template,
          count: g.count,
          example: g.examples[0],
        }),
      });
  }
  const exemplars = new Map<string, Span>();
  for (const s of incident.spans.filter((s) => s.status === "error")) {
    const key = `${componentOf(s)}|${s.attributes["http.status_code"]}`;
    const old = exemplars.get(key);
    if (
      !old ||
      s.durationMs > old.durationMs ||
      (s.durationMs === old.durationMs &&
        Date.parse(s.start) < Date.parse(old.start))
    )
      exemplars.set(key, s);
  }
  for (const [, s] of [...exemplars].sort(([a], [b]) => a.localeCompare(b)))
    templates.push({
      component: componentOf(s),
      type: "span",
      text: JSON.stringify(s),
    });
  const last: ComparisonItem[] = [];
  // Preserve complete lines from the tail; never claim a clipped line as evidence.
  for (const item of raw.filter((i) => i.error).reverse()) {
    if (bundle([item, ...last]).tokens > budget) break;
    last.unshift(item);
  }
  return { rawDump, templated: bundle(templates), truncated: bundle(last) };
}
export const naiveBundle = (t: Telemetry) => comparisonBundles(t).rawDump;
export function packEvidence(
  t: Telemetry,
  ranking: Ranking,
  { budgetTokens }: { budgetTokens: number },
): EvidenceBundle {
  if (!Number.isFinite(budgetTokens) || budgetTokens < 0)
    throw new Error("Token budget must be finite and non-negative.");
  const budget = Math.floor(budgetTokens),
    candidates: PackedItem[] = [];
  const add = (
    id: string,
    component: string,
    text: string,
    usefulness: number,
    type: string,
  ) => {
    const rendered = `[${id}] ${component}: ${text}\n`;
    candidates.push({
      id,
      component,
      text: rendered,
      tokens: estimateTokens(rendered),
      usefulness,
      type,
    });
  };
  add("onset", "incident", `Detected onset ${ranking.onset}`, 1000, "onset");
  for (const [index, s] of ranking.suspects.slice(0, 3).entries()) {
    add(
      `summary-${s.component}`,
      s.component,
      `${s.role}; suspected ${s.kind}; score ${s.score.toFixed(3)}; ${Object.entries(
        s.signals,
      )
        .map(([k, v]) => `${k}=${v.toFixed(2)}`)
        .join(", ")}`,
      95 - index * 10,
      "summary",
    );
    for (const e of s.evidence)
      add(
        `${s.component}-${e.id}`,
        s.component,
        e.text,
        e.type === "metric"
          ? 85 - index * 10
          : e.type === "change"
            ? 55 - index * 10
            : 70 - index * 10,
        e.type,
      );
    const exemplar = s.evidence.find((e) => e.type === "span");
    const source = exemplar
      ? t.spans.find(
          (p) => p.spanId === exemplar.id && p.traceId === exemplar.traceId,
        )
      : undefined;
    if (source) {
      const tree = buildTraceTrees(
        t.spans.filter((p) => p.traceId === source.traceId),
      );
      const lines: string[] = [];
      function critical(node: TraceNode, depth: number) {
        lines.push(
          `${"  ".repeat(depth)}${componentOf(node.span)} ${node.span.durationMs.toFixed(0)}ms ${node.span.status} [${node.span.spanId}]`,
        );
        const children = [...node.children].sort(
          (a, b) => b.span.durationMs - a.span.durationMs,
        );
        if (children[0]) critical(children[0], depth + 1);
      }
      for (const n of tree) critical(n, 0);
      add(
        `trace-${source.traceId}`,
        s.component,
        `Critical path\n${lines.join("\n")}`,
        100 - index * 10,
        "trace",
      );
    }
  }
  const items: PackedItem[] = [];
  let tokens = 0;
  const onset = candidates.shift()!;
  if (onset.tokens <= budget) {
    items.push(onset);
    tokens += onset.tokens;
  } else return { items: [], tokens: 0, budgetTokens: budget, text: "" };
  const seen = new Set(["onset"]);
  for (const item of candidates.sort(
    (a, b) =>
      b.usefulness / b.tokens - a.usefulness / a.tokens ||
      a.id.localeCompare(b.id),
  )) {
    if (!seen.has(item.id) && tokens + item.tokens <= budget) {
      items.push(item);
      tokens += item.tokens;
      seen.add(item.id);
    }
  }
  return {
    items,
    tokens,
    budgetTokens: budget,
    text: items.map((i) => i.text).join(""),
  };
}
