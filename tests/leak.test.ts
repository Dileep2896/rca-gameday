import { rankSuspects } from "../src/engine/rank";
import { mulberry32 } from "../src/gameday/rng";
import type { Telemetry } from "../src/engine/types";
import { expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { generateScenario } from "../src/gameday/generator";
import { DEV_SEEDS, GAMEDAY_SEEDS, SHIFT_SEEDS } from "../src/gameday/suites";
import { KINDS } from "../src/engine/types";
it("does not leak labels or vary telemetry shapes across development, standard, and shifted scenarios", () => {
  const spanShapes = new Set<string>(),
    logShapes = new Set<string>();
  for (const seed of [...DEV_SEEDS, ...GAMEDAY_SEEDS, ...SHIFT_SEEDS]) {
    const t = generateScenario(seed).telemetry;
    const json = JSON.stringify(t).toLowerCase();
    for (const word of [...KINDS, "root", "inject", "answer", "label"])
      expect(json.includes(word), `seed ${seed}: ${word}`).toBe(false);
    expect(Object.keys(t).sort()).toEqual([
      "changes",
      "logs",
      "metrics",
      "spans",
      "window",
    ]);
    for (const s of t.spans)
      spanShapes.add(
        JSON.stringify([
          Object.keys(s).sort(),
          Object.keys(s.attributes).sort(),
        ]),
      );
    for (const l of t.logs)
      logShapes.add(
        JSON.stringify([
          Object.keys(l).sort(),
          Object.keys(l.attributes).sort(),
        ]),
      );
  }
  expect(spanShapes.size).toBe(1);
  expect(logShapes.size).toBe(1);
});
it("engine modules never import generator, scorer or answers", () => {
  for (const file of readdirSync("src/engine").filter((f) => f.endsWith(".ts")))
    expect(readFileSync(`src/engine/${file}`, "utf8")).not.toMatch(
      /(?:from|import\s*\()[^\n]*(?:gameday\/(?:answer|generator|score))/,
    );
});
it("production answer reads stay within the scorer", () => {
  for (const dir of ["src/engine", "src/ui"]) {
    const files = readdirSync(dir, { recursive: true }).filter((f) =>
      /\.tsx?$/.test(String(f)),
    );
    for (const file of files)
      expect(readFileSync(`${dir}/${file}`, "utf8")).not.toMatch(
        /\.answer\b|\bAnswerKey\b/,
      );
  }
});

it("ranking ignores randomized IDs and shuffled telemetry order", () => {
  const rng = mulberry32(87491);
  const randomId = () =>
    Math.floor(rng() * Number.MAX_SAFE_INTEGER).toString(16);
  function shuffle<T>(items: T[]) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }
  const semantic = (t: Telemetry) => {
    const r = rankSuspects(t);
    return {
      confidence: r.confidence,
      onset: r.onset,
      suspects: r.suspects.map((s) => ({
        component: s.component,
        score: s.score,
        kind: s.kind,
        role: s.role,
        signals: s.signals,
      })),
    };
  };
  for (const seed of DEV_SEEDS) {
    const t = generateScenario(seed).telemetry;
    const expected = semantic(t);
    const traces = new Map<string, string>(),
      spans = new Map<string, string>();
    for (const s of t.spans) {
      if (!traces.has(s.traceId)) traces.set(s.traceId, randomId());
      spans.set(`${s.traceId}/${s.spanId}`, randomId());
    }
    for (const s of t.spans) {
      const old = s.traceId;
      s.spanId = spans.get(`${old}/${s.spanId}`)!;
      if (s.parentSpanId)
        s.parentSpanId = spans.get(`${old}/${s.parentSpanId}`) ?? randomId();
      s.traceId = traces.get(old)!;
    }
    for (const l of t.logs)
      if (l.traceId) l.traceId = traces.get(l.traceId) ?? randomId();
    for (const c of t.changes) c.id = randomId();
    shuffle(t.spans);
    shuffle(t.logs);
    shuffle(t.metrics);
    shuffle(t.changes);
    expect(semantic(t), `seed ${seed}`).toEqual(expected);
  }
}, 30000);
