import { expect, it } from "vitest";
import {
  packEvidence,
  naiveBundle,
  estimateTokens,
  comparisonBundles,
} from "../src/engine/pack";
import { MockNarrator } from "../src/engine/narrator";
import { rankSuspects } from "../src/engine/rank";
import { slowFixture, at, span, emptyTelemetry } from "./fixtures";
it("estimates tokens using rounded character length / 4", () => {
  expect(estimateTokens("abcde")).toBe(2);
  expect(estimateTokens("")).toBe(0);
});
it.each([0, 1, 20, 100, 1200])("never exceeds %i tokens", (budgetTokens) => {
  const t = slowFixture(),
    p = packEvidence(t, rankSuspects(t), { budgetTokens });
  expect(p.items.reduce((n, i) => n + i.tokens, 0)).toBeLessThanOrEqual(
    budgetTokens,
  );
  expect(p.tokens).toBeLessThanOrEqual(budgetTokens);
});
it("rejects negative and non-finite budgets", () => {
  const t = slowFixture();
  for (const budgetTokens of [-1, NaN, Infinity])
    expect(() => packEvidence(t, rankSuspects(t), { budgetTokens })).toThrow();
});
it("keeps onset and stable ids, without duplicate items", () => {
  const t = slowFixture(),
    r = rankSuspects(t),
    a = packEvidence(t, r, { budgetTokens: 1200 });
  expect(a.items[0].id).toBe("onset");
  expect(a).toEqual(packEvidence(t, r, { budgetTokens: 1200 }));
  expect(new Set(a.items.map((i) => i.id)).size).toBe(a.items.length);
  expect(a.items.some((i) => i.component === "postgres")).toBe(true);
});
it("naive bundle includes only incident warnings/errors and error spans", () => {
  const t = slowFixture();
  t.logs.push(
    {
      ts: at(1),
      service: "web",
      severity: "ERROR",
      body: "baseline sentinel",
      attributes: {},
    },
    {
      ts: at(31),
      service: "web",
      severity: "INFO",
      body: "info sentinel",
      attributes: {},
    },
  );
  const text = naiveBundle(t).text;
  expect(text).not.toContain("sentinel");
  expect(text).toContain("request failed");
  expect(text).toContain("durationMs");
});
it("mock narrator only cites included evidence ids", () => {
  const t = slowFixture(),
    r = rankSuspects(t),
    p = packEvidence(t, r, { budgetTokens: 1200 });
  const narration = new MockNarrator().narrate(p, r);
  expect(narration.mode).toBe("mock");
  for (const id of narration.citations)
    expect(p.items.some((i) => i.id === id)).toBe(true);
  expect(new MockNarrator().narrate(p, r)).toEqual(narration);
});

it("looks up exemplar spans by trace and span ID together", () => {
  const t = emptyTelemetry();
  t.spans = [
    span("same", "wrong", null, 1),
    { ...span("same", "cart", null, 800), traceId: "correct-trace" },
  ];
  const ranking = rankSuspects(t);
  const pack = packEvidence(t, ranking, { budgetTokens: 1200 });
  const trace = pack.items.find((i) => i.id === "trace-correct-trace");
  expect(trace).toBeDefined();
  expect(trace!.text).toContain("cart 800ms");
});
it("deduplicates without caps and truncates only complete raw error lines", () => {
  const t = slowFixture();
  const arms = comparisonBundles(t, 300);
  expect(arms.rawDump.tokens).toBeGreaterThan(arms.templated.tokens);
  expect(arms.truncated.tokens).toBeLessThanOrEqual(300);
  for (const item of arms.truncated.items)
    expect(() => JSON.parse(item.text)).not.toThrow();
  const templates = arms.templated.items
    .filter((i) => i.type === "template")
    .map((i) => JSON.parse(i.text));
  expect(templates.find((i) => i.component === "web").count).toBe(45);
  expect(arms.templated.items.filter((i) => i.type === "span")).toHaveLength(4);
});
