import { expect, it } from "vitest";
import saved from "../bench-results.json";
import { createEvaluation } from "../scripts/evaluation";
import { renderResults } from "../scripts/results-markdown";
import { readFileSync } from "node:fs";
it("regenerates the frozen suites exactly and meets absolute evaluation floors", () => {
  const result = createEvaluation();
  expect(result).toEqual(saved);
  expect(result.rows).toHaveLength(36);
  expect(result.shifted.rows).toHaveLength(18);
  expect(result.aggregates.engineTop1).toBeGreaterThanOrEqual(0.5);
  expect(result.aggregates.engineTop1).toBeGreaterThan(
    result.aggregates.baselineTop1,
  );
  for (const suite of [result, result.shifted]) {
    expect(suite.aggregates.engineTop3).toBeGreaterThanOrEqual(
      suite.aggregates.engineTop1,
    );
    expect(suite.aggregates.calibration.reduce((n, b) => n + b.n, 0)).toBe(
      suite.rows.length,
    );
    for (const row of suite.rows) {
      expect(row.packedTokens).toBeLessThanOrEqual(1200);
      expect(row.tokens.truncated.tokens).toBeLessThanOrEqual(1200);
      expect(row.gateAllowed).toBe(row.confidence >= 0.7);
    }
    expect(suite.aggregates.tokens.rawDump.meanTokens).toBeGreaterThan(
      suite.aggregates.tokens.templated.meanTokens,
    );
    expect(suite.aggregates.tokens.templated.meanTokens).toBeGreaterThan(
      suite.aggregates.tokens.packed.meanTokens,
    );
  }
}, 60000);
it("generates README metrics from the saved artifact", () => {
  expect(readFileSync("README.md", "utf8")).toContain(renderResults(saved));
});
