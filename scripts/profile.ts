import { generateScenario } from "../src/gameday/generator";
import { rankSuspects } from "../src/engine/rank";
import { DEV_SEEDS } from "../src/gameday/suites";
const timings: number[] = [];
for (const seed of DEV_SEEDS) {
  const t = generateScenario(seed).telemetry;
  const start = performance.now();
  rankSuspects(t);
  timings.push(performance.now() - start);
}
console.log(
  JSON.stringify(
    {
      scenarios: timings.length,
      maxMs: Math.max(...timings),
      meanMs: timings.reduce((a, b) => a + b, 0) / timings.length,
      timings,
    },
    null,
    2,
  ),
);
if (Math.max(...timings) >= 150) process.exitCode = 1;
