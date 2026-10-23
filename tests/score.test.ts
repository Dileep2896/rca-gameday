import saved from "../bench-results.json";
import { expect, it } from "vitest";
import {
  scoreRun,
  aggregateRows,
  shuffledControl,
  evaluateScenario,
} from "../src/gameday/score";
import { generateScenario } from "../src/gameday/generator";
import { rankSuspects } from "../src/engine/rank";
import { packEvidence } from "../src/engine/pack";
import { loudestComponent } from "../src/engine/baseline";
it("compares predictions to the supplied key", () => {
  const { telemetry, answer } = generateScenario(1);
  const ranking = rankSuspects(telemetry),
    packed = packEvidence(telemetry, ranking, { budgetTokens: 1200 });
  const row = scoreRun(1, ranking, loudestComponent(telemetry), packed, 1000, {
    ...answer,
    rootComponent: "absent",
  });
  expect(row.top1Hit).toBe(false);
  expect(row.top3Hit).toBe(false);
  expect(row.rootEvidenceRetained).toBe(false);
});
it("uses null rather than fabricated perfect precision when no gates open", () => {
  const a = aggregateRows([]);
  expect(a.gate.precision).toBeNull();
  expect(a.calibration.every((b) => b.hitRate === null)).toBe(true);
});
it("calculates calibration and gate precision and recall with explicit denominators", () => {
  const r = evaluateScenario(1);
  const a = aggregateRows([
    { ...r, confidence: 0.8, gateAllowed: true, top1Hit: true },
    { ...r, confidence: 0.8, gateAllowed: true, top1Hit: false },
    { ...r, confidence: 0.5, gateAllowed: false, top1Hit: true },
  ]);
  expect(a.gate.precision).toBe(0.5);
  expect(a.gate.recall).toBe(0.5);
  expect(a.calibration[2].n).toBe(2);
  expect(a.calibration[2].hitRate).toBe(0.5);
});
it("averages 200 derangements near analytic chance and far below real accuracy", () => {
  for (const suite of [saved, saved.shifted]) {
    const control = shuffledControl(suite.rows);
    expect(control.repetitions).toBe(200);
    expect(
      Math.abs(control.meanAccuracy - control.analyticChance),
    ).toBeLessThan(0.1);
    expect(suite.aggregates.engineTop1 - control.meanAccuracy).toBeGreaterThan(
      0.3,
    );
    expect(control.constantModalAccuracy).toBe(
      suite.aggregates.baselines.prior.top1,
    );
    const constant = shuffledControl(
      suite.rows.map((r) => ({
        ...r,
        engineTop1: control.constantModalPrediction,
        top1Hit: r.trueComponent === control.constantModalPrediction,
      })),
    );
    expect(constant.meanAccuracy).toBeCloseTo(
      control.constantModalAccuracy,
      12,
    );
    expect(control.constantModalShuffledAccuracy).toBe(
      control.constantModalAccuracy,
    );
  }
});
it("does not count a ranking summary as retained root evidence", () => {
  const { telemetry, answer } = generateScenario(1);
  const ranking = rankSuspects(telemetry);
  const packed = packEvidence(telemetry, ranking, { budgetTokens: 1200 });
  packed.items = packed.items.filter((i) => i.type === "summary");
  expect(scoreRun(1, ranking, [], packed, 0, answer).rootEvidenceRetained).toBe(
    false,
  );
});
