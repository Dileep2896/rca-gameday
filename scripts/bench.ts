import { readFileSync, writeFileSync } from "node:fs";
import { runBench } from "../src/gameday/score";
import { DEV_SEEDS } from "../src/gameday/suites";
import { createEvaluation, fingerprints } from "./evaluation";
import { renderResults } from "./results-markdown";
const dev = process.argv.includes("--dev");
const freeze = process.argv.includes("--freeze");
if (freeze && !dev) throw new Error("Freeze uses development seeds only.");
const result = dev ? runBench(DEV_SEEDS) : createEvaluation();
console.table(
  result.rows.map((r) => ({
    seed: r.seed,
    kind: r.kind,
    truth: r.trueComponent,
    engine: r.engineTop1,
    hit: r.top1Hit,
    confidence: r.confidence.toFixed(3),
    templated: r.tokens.templated.tokens,
    packed: r.packedTokens,
  })),
);
console.log(JSON.stringify(result.aggregates, null, 2));
if (freeze) {
  if (result.aggregates.engineTop1 < 0.65 || result.aggregates.engineTop1 > 0.9)
    throw new Error("Development accuracy outside declared target.");
  writeFileSync(
    "evaluation-freeze.json",
    JSON.stringify(
      {
        target: [0.65, 0.9],
        tuningSeeds: DEV_SEEDS,
        devTop1: result.aggregates.engineTop1,
        ...fingerprints(),
      },
      null,
      2,
    ) + "\n",
    { flag: "wx" },
  );
}
if (!dev && "shifted" in result) {
  writeFileSync("bench-results.json", JSON.stringify(result, null, 2) + "\n");
  // Read back the artifact: README tables and the UI share the same source.
  const saved = JSON.parse(
    readFileSync("bench-results.json", "utf8"),
  ) as ReturnType<typeof createEvaluation>;
  const readme = readFileSync("README.md", "utf8");
  writeFileSync(
    "README.md",
    readme.replace(
      /<!-- BENCH_RESULTS_START -->[\s\S]*?<!-- BENCH_RESULTS_END -->/,
      `<!-- BENCH_RESULTS_START -->\n${renderResults(saved)}\n<!-- BENCH_RESULTS_END -->`,
    ),
  );
  console.log(
    "Shift suite:",
    JSON.stringify(saved.shifted.aggregates, null, 2),
  );
}
