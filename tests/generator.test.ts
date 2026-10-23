import { expect, it } from "vitest";
import { generateScenario } from "../src/gameday/generator";
import { KINDS } from "../src/engine/types";
import { DEV_SEEDS, GAMEDAY_SEEDS, kindForSeed } from "../src/gameday/suites";
it("is byte-identical for a repeated seed", () =>
  expect(JSON.stringify(generateScenario(4))).toBe(
    JSON.stringify(generateScenario(4)),
  ));
it("varies between seeds", () =>
  expect(generateScenario(2).telemetry).not.toEqual(
    generateScenario(3).telemetry,
  ));
it.each(KINDS)("produces baseline and incident telemetry for %s", (kind) => {
  const { telemetry: t } = generateScenario(2, kind);
  expect(t.spans.length).toBeGreaterThan(4000);
  expect(t.metrics.length).toBeGreaterThan(1000);
  expect(t.logs.length).toBeGreaterThan(200);
  expect(Date.parse(t.window.incidentStart) - Date.parse(t.window.start)).toBe(
    30 * 60000,
  );
  expect(Date.parse(t.window.end) - Date.parse(t.window.incidentStart)).toBe(
    15 * 60000,
  );
  expect(t.changes.length).toBeGreaterThan(0);
});
it("balances held-out kinds and keeps development seeds separate", () => {
  expect(DEV_SEEDS).toHaveLength(12);
  expect(GAMEDAY_SEEDS).toHaveLength(36);
  for (const kind of KINDS)
    expect(GAMEDAY_SEEDS.filter((s) => kindForSeed(s) === kind)).toHaveLength(
      6,
    );
  expect(DEV_SEEDS.some((s) => GAMEDAY_SEEDS.includes(s))).toBe(false);
});
it("emits at most one error log per failing span, including repeated child calls", () => {
  for (const seed of DEV_SEEDS) {
    const { telemetry } = generateScenario(seed);
    const spans = new Map<string, number>(), logs = new Map<string, number>();
    for (const s of telemetry.spans.filter(s => s.status === "error")) {
      const component = String(s.attributes["peer.service"] || s.service);
      const key = `${s.traceId}/${component}`;
      spans.set(key, (spans.get(key) ?? 0) + 1);
    }
    for (const l of telemetry.logs.filter(l => l.severity === "ERROR" && l.traceId)) {
      const key = `${l.traceId}/${l.service}`;
      logs.set(key, (logs.get(key) ?? 0) + 1);
    }
    for (const [key, count] of logs) expect(count, key).toBeLessThanOrEqual(spans.get(key) ?? 0);
  }
});
