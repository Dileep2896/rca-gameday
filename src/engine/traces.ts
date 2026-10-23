import type { Span } from "./types";
export interface TraceNode {
  span: Span;
  children: TraceNode[];
}
export const componentOf = (span: Span) =>
  span.kind === "client" && span.attributes["peer.service"]
    ? String(span.attributes["peer.service"])
    : span.service;
const key = (span: Span) => `${span.traceId}/${span.spanId}`;
export function traceIndex(spans: Span[]) {
  const nodes = new Map(
    spans.map((span) => [key(span), { span, children: [] as TraceNode[] }]),
  );
  for (const node of nodes.values())
    if (node.span.parentSpanId)
      nodes
        .get(`${node.span.traceId}/${node.span.parentSpanId}`)
        ?.children.push(node);
  return nodes;
}
export function buildTraceTrees(spans: Span[]): TraceNode[] {
  const nodes = traceIndex(spans);
  return [...nodes.values()].filter(
    (n) =>
      !n.span.parentSpanId ||
      !nodes.has(`${n.span.traceId}/${n.span.parentSpanId}`),
  );
}
export function exclusiveTime(parent: Span, children: Span[]): number {
  if (children.length === 0) return parent.durationMs;
  const start = Date.parse(parent.start),
    end = start + parent.durationMs;
  const intervals = children
    .map((c) => [
      Math.max(start, Date.parse(c.start)),
      Math.min(end, Date.parse(c.start) + c.durationMs),
    ])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  let covered = 0,
    cursor = start;
  for (const [a, b] of intervals) {
    covered += Math.max(0, b - Math.max(a, cursor));
    cursor = Math.max(cursor, b);
  }
  return Math.max(0, parent.durationMs - covered);
}
export interface TraceStats {
  origins: number;
  propagated: number;
  errors: number;
  selfTimes: number[];
  fanouts: number[];
  exemplars: Span[];
}
export function analyzeTraces(spans: Span[]): Record<string, TraceStats> {
  const nodes = traceIndex(spans),
    result: Record<string, TraceStats> = {};
  for (const { span, children } of nodes.values()) {
    const component = componentOf(span);
    const s = (result[component] ??= {
      origins: 0,
      propagated: 0,
      errors: 0,
      selfTimes: [],
      fanouts: [],
      exemplars: [],
    });
    s.selfTimes.push(
      exclusiveTime(
        span,
        children.map((c) => c.span),
      ),
    );
    if (span.kind !== "client") s.fanouts.push(children.length);
    if (span.status === "error") {
      s.errors++;
      if (children.some((c) => c.span.status === "error")) s.propagated++;
      else s.origins++;
    }
    const best = s.exemplars[0];
    if (
      !best ||
      Number(span.status === "error") > Number(best.status === "error") ||
      (span.status === best.status &&
        (span.durationMs > best.durationMs ||
          (span.durationMs === best.durationMs &&
            Date.parse(span.start) < Date.parse(best.start))))
    )
      s.exemplars = [span];
  }
  return result;
}
