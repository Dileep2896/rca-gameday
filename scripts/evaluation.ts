import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { WEIGHTS } from "../src/engine/rank";
import {
  GENERATOR_PARAMETERS,
  SHIFT_PARAMETERS,
} from "../src/gameday/generator";
import { runBench } from "../src/gameday/score";
import { SHIFT_SEEDS } from "../src/gameday/suites";
export const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function fingerprints() {
  const files = [
    "src/gameday/generator.ts",
    "src/gameday/suites.ts",
    "src/gameday/rng.ts",
    "src/gameday/topology.ts",
    ...readdirSync("src/engine")
      .filter((f) => f.endsWith(".ts"))
      .map((f) => `src/engine/${f}`),
  ].sort();
  return {
    weightsHash: sha256(JSON.stringify(WEIGHTS)),
    generatorParametersHash: sha256(
      JSON.stringify({
        standard: GENERATOR_PARAMETERS,
        shifted: SHIFT_PARAMETERS,
      }),
    ),
    implementationHash: sha256(
      files.map((file) => `${file}\n${readFileSync(file, "utf8")}`).join("\n"),
    ),
  };
}
export function createEvaluation() {
  const frozen = JSON.parse(readFileSync("evaluation-freeze.json", "utf8"));
  const hashes = fingerprints();
  for (const key of Object.keys(hashes) as (keyof typeof hashes)[]) {
    if (hashes[key] !== frozen[key])
      throw new Error(
        `Frozen ${key} differs; evaluation must not tune on suite outcomes.`,
      );
  }
  return {
    ...runBench(),
    ...hashes,
    protocol: frozen,
    shifted: runBench(SHIFT_SEEDS),
  };
}
