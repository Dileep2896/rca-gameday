import type {
  aggregateRows,
  BenchRow,
  shuffledControl,
} from "../src/gameday/score";
type Summary = Omit<ReturnType<typeof aggregateRows>, "bestBaseline"> & {
  bestBaseline: string;
};
type Report = {
  aggregates: Summary;
  shifted: { aggregates: Summary; rows: BenchRow[] };
  rows: BenchRow[];
  controls: ReturnType<typeof shuffledControl>;
  weightsHash: string;
  generatorParametersHash: string;
};
export function renderResults(result: Report) {
  const a = result.aggregates,
    shift = result.shifted.aggregates;
  const pct = (v: number | null) =>
    v === null ? "—" : `${(v * 100).toFixed(1)}%`;
  const table = (headers: string[], rows: (string | number)[][]) =>
    [headers, headers.map(() => "---"), ...rows]
      .map((row) => `| ${row.join(" | ")} |`)
      .join("\n");
  return [
    `Measured on synthetic seed data. Standard suite: ${a.n} incidents. Shifted suite: ${shift.n}.`,
    table(
      [
        "Predictor",
        "Standard top-1",
        "Standard top-3",
        "Shifted top-1",
        "Shifted top-3",
      ],
      [
        [
          "Engine",
          pct(a.engineTop1),
          pct(a.engineTop3),
          pct(shift.engineTop1),
          pct(shift.engineTop3),
        ],
        ...Object.entries(a.baselines).map(([name, b]) => [
          name,
          pct(b.top1),
          pct(b.top3),
          pct(shift.baselines[name as keyof typeof shift.baselines].top1),
          pct(shift.baselines[name as keyof typeof shift.baselines].top3),
        ]),
      ],
    ),
    `Best standard comparator: ${a.bestBaseline}. Headline reduction against templated: ${pct(a.tokenReduction)}.`,
    table(
      [
        "Token arm",
        "Standard mean tokens",
        "Root retained",
        "Shifted mean tokens",
        "Root retained",
      ],
      Object.entries(a.tokens).map(([name, arm]) => {
        const s = shift.tokens[name as keyof typeof shift.tokens];
        return [
          name === "rawDump" ? "rawDump (dump everything)" : name,
          arm.meanTokens.toFixed(0),
          pct(arm.rootEvidenceRetained),
          s.meanTokens.toFixed(0),
          pct(s.rootEvidenceRetained),
        ];
      }),
    ),
    table(
      ["Measure", "Standard", "Shifted"],
      [
        ["Kind accuracy", pct(a.kindAccuracy), pct(shift.kindAccuracy)],
        [
          "Mean onset error (minutes)",
          a.onsetErrorMin.toFixed(2),
          shift.onsetErrorMin.toFixed(2),
        ],
        ["Brier score", a.brier.toFixed(4), shift.brier.toFixed(4)],
        [
          "Confidence on hits / misses",
          `${pct(a.meanConfidenceHits)} / ${pct(a.meanConfidenceMisses)}`,
          `${pct(shift.meanConfidenceHits)} / ${pct(shift.meanConfidenceMisses)}`,
        ],
        [
          "Gate precision / recall",
          `${pct(a.gate.precision)} / ${pct(a.gate.recall)}`,
          `${pct(shift.gate.precision)} / ${pct(shift.gate.recall)}`,
        ],
        [
          "Wrong auto-fixes / allowed",
          `${a.gate.wrongAutoFix} / ${a.gate.allowed}`,
          `${shift.gate.wrongAutoFix} / ${shift.gate.allowed}`,
        ],
      ],
    ),
    table(
      ["Confidence band", "Incidents", "Hit rate", "Mean confidence"],
      a.calibration.map((b) => [
        b.band,
        b.n,
        pct(b.hitRate),
        pct(b.meanConfidence),
      ]),
    ),
    table(
      ["Fault kind", "Incidents", "Engine top-1"],
      Object.entries(a.perKind).map(([k, b]) => [k, b.n, pct(b.top1)]),
    ),
    table(
      ["Instrumentation", "Incidents", "Engine top-1"],
      Object.entries(a.instrumentation).map(([k, b]) => [k, b.n, pct(b.top1)]),
    ),
    "Single-signal ablation (same standard suite, deterministic alphabetical ties; no retuning):",
    table(
      ["Signal alone", "Top-1", "Top-3"],
      Object.entries(a.ablations).map(([k, b]) => [
        k,
        pct(b.top1),
        pct(b.top3),
      ]),
    ),
    `Shuffled-label control: ${result.controls.repetitions} random index derangements, mean ${pct(result.controls.meanAccuracy)}, analytic chance ${pct(result.controls.analyticChance)}. A fixed development-modal prediction (${result.controls.constantModalPrediction}) scores ${pct(result.controls.constantModalAccuracy)} both before and after shuffling.`,
    `Standard misses: ${
      result.rows
        .filter((r) => !r.top1Hit)
        .map((r) => `#${r.seed}: ${r.engineTop1} → truth ${r.trueComponent}`)
        .join("; ") || "none"
    }.`,
    `Shifted misses: ${
      result.shifted.rows
        .filter((r) => !r.top1Hit)
        .map((r) => `#${r.seed}: ${r.engineTop1} → truth ${r.trueComponent}`)
        .join("; ") || "none"
    }.`,
    `Frozen weights SHA-256: \`${result.weightsHash}\`. Generator parameters SHA-256: \`${result.generatorParametersHash}\`.`,
  ].join("\n\n");
}
