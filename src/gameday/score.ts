import type { AnswerKey } from "./answer";
import { generateScenario } from "./generator";
import { DEV_SEEDS, GAMEDAY_SEEDS } from "./suites";
import { rankSuspects, WEIGHTS } from "../engine/rank";
import {
  baselineRankings,
  BASELINE_NAMES,
  type BaselineName,
} from "../engine/baseline";
import {
  comparisonBundles,
  packEvidence,
  type EvidenceBundle,
} from "../engine/pack";
import { mean, type Ranking, type Signals } from "../engine/types";
import { alertHeadline } from "../engine/windows";
import { COMPONENTS } from "./topology";
import { mulberry32 } from "./rng";
export const TOKEN_BUDGET = 1200;
export const TOKEN_ARMS = [
  "rawDump",
  "templated",
  "truncated",
  "packed",
] as const;
export type Arm = (typeof TOKEN_ARMS)[number];
interface Prediction {
  top1: string;
  top3: string[];
  top1Hit: boolean;
  top3Hit: boolean;
}
interface TokenScore {
  tokens: number;
  rootEvidenceRetained: boolean;
}
export interface BenchRow {
  seed: number;
  kind: string;
  trueComponent: string;
  engineTop1: string;
  engineTop3: string[];
  baselineTop1: string;
  baselineTop3: string[];
  top1Hit: boolean;
  top3Hit: boolean;
  baselineHit: boolean;
  baselineTop3Hit: boolean;
  baselines: Record<BaselineName, Prediction>;
  ablations: Record<string, Prediction>;
  tokens: Record<Arm, TokenScore>;
  confidence: number;
  gateAllowed: boolean;
  naiveTokens: number;
  packedTokens: number;
  rootEvidenceRetained: boolean;
  kindHit: boolean;
  guessedKind: string;
  onsetErrorMin: number;
  instrumentPeers: boolean;
  alertHeadline: string;
}
let prior: string[] | undefined;
// This prior is derived ONLY from development labels, never evaluation labels.
export function developmentPrior() {
  if (!prior) {
    const counts = new Map<string, number>(COMPONENTS.map((c) => [c, 0]));
    for (const seed of DEV_SEEDS) {
      const root = generateScenario(seed).answer.rootComponent;
      counts.set(root, (counts.get(root) ?? 0) + 1);
    }
    prior = [...counts]
      .sort(([a, n], [b, m]) => m - n || a.localeCompare(b))
      .map(([c]) => c);
  }
  return [...prior];
}
function prediction(components: string[], root: string): Prediction {
  return {
    top1: components[0] ?? "none",
    top3: components.slice(0, 3),
    top1Hit: components[0] === root,
    top3Hit: components.slice(0, 3).includes(root),
  };
}
export function scoreRun(
  seed: number,
  ranking: Ranking,
  baseline: string[],
  packed: EvidenceBundle,
  naiveTokens: number,
  answer: AnswerKey,
): BenchRow {
  const p = prediction(
    ranking.suspects.map((s) => s.component),
    answer.rootComponent,
  );
  const b = prediction(baseline, answer.rootComponent);
  const retained = packed.items.some(
    (i) =>
      ["span", "metric", "template", "trace", "change"].includes(i.type) &&
      i.component === answer.rootComponent,
  );
  return {
    seed,
    kind: answer.kind,
    trueComponent: answer.rootComponent,
    engineTop1: p.top1,
    engineTop3: p.top3,
    top1Hit: p.top1Hit,
    top3Hit: p.top3Hit,
    baselineTop1: b.top1,
    baselineTop3: b.top3,
    baselineHit: b.top1Hit,
    baselineTop3Hit: b.top3Hit,
    baselines: Object.fromEntries(
      BASELINE_NAMES.map((name) => [name, b]),
    ) as Record<BaselineName, Prediction>,
    ablations: {},
    tokens: {
      rawDump: { tokens: naiveTokens, rootEvidenceRetained: false },
      templated: { tokens: 0, rootEvidenceRetained: false },
      truncated: { tokens: 0, rootEvidenceRetained: false },
      packed: { tokens: packed.tokens, rootEvidenceRetained: retained },
    },
    confidence: ranking.confidence,
    gateAllowed: ranking.confidence >= 0.7,
    naiveTokens,
    packedTokens: packed.tokens,
    rootEvidenceRetained: retained,
    kindHit: ranking.suspects[0]?.kind === answer.kind,
    guessedKind: ranking.suspects[0]?.kind ?? "none",
    onsetErrorMin:
      Math.abs(Date.parse(ranking.onset) - Date.parse(answer.onset)) / 60000,
    instrumentPeers: answer.instrumentPeers ?? true,
    alertHeadline: "",
  };
}
export function evaluateScenario(seed: number): BenchRow {
  const { telemetry, answer } = generateScenario(seed);
  const ranking = rankSuspects(telemetry);
  const comparators = baselineRankings(telemetry, developmentPrior());
  const bundles = comparisonBundles(telemetry, TOKEN_BUDGET);
  const row = scoreRun(
    seed,
    ranking,
    comparators.loudest,
    packEvidence(telemetry, ranking, { budgetTokens: TOKEN_BUDGET }),
    bundles.rawDump.tokens,
    answer,
  );
  for (const name of BASELINE_NAMES)
    row.baselines[name] = prediction(comparators[name], answer.rootComponent);
  for (const key of Object.keys(WEIGHTS) as (keyof Signals)[]) {
    const ordered = [...ranking.suspects].sort(
      (a, b) =>
        b.signals[key] - a.signals[key] ||
        a.component.localeCompare(b.component),
    );
    row.ablations[key] = prediction(
      ordered.map((s) => s.component),
      answer.rootComponent,
    );
  }
  for (const arm of ["rawDump", "templated", "truncated"] as const)
    row.tokens[arm] = {
      tokens: bundles[arm].tokens,
      rootEvidenceRetained: bundles[arm].items.some(
        (i) => i.component === answer.rootComponent,
      ),
    };
  row.alertHeadline = alertHeadline(telemetry);
  return row;
}
export function revealScenario(seed: number) {
  const { answer } = generateScenario(seed);
  return {
    component: answer.rootComponent,
    kind: answer.kind,
    onset: answer.onset,
    note: answer.note,
  };
}
export function aggregateRows(rows: BenchRow[]) {
  const rate = (predicate: (r: BenchRow) => boolean) =>
    rows.length ? rows.filter(predicate).length / rows.length : 0;
  const hits = rows.filter((r) => r.top1Hit),
    misses = rows.filter((r) => !r.top1Hit),
    allowed = rows.filter((r) => r.gateAllowed),
    correctAllowed = allowed.filter((r) => r.top1Hit);
  const calibration = [
    { band: "< 0.4", min: 0, max: 0.4 },
    { band: "0.4–0.7", min: 0.4, max: 0.7 },
    { band: "≥ 0.7", min: 0.7, max: 1.01 },
  ].map((b) => {
    const selected = rows.filter(
      (r) => r.confidence >= b.min && r.confidence < b.max,
    );
    return {
      band: b.band,
      n: selected.length,
      hitRate: selected.length
        ? selected.filter((r) => r.top1Hit).length / selected.length
        : null,
      meanConfidence: selected.length
        ? mean(selected.map((r) => r.confidence))
        : null,
    };
  });
  const baselines = Object.fromEntries(
    BASELINE_NAMES.map((name) => [
      name,
      {
        top1: rate((r) => r.baselines[name].top1Hit),
        top3: rate((r) => r.baselines[name].top3Hit),
      },
    ]),
  ) as Record<BaselineName, { top1: number; top3: number }>;
  const bestBaseline = [...BASELINE_NAMES].sort(
    (a, b) => baselines[b].top1 - baselines[a].top1 || a.localeCompare(b),
  )[0];
  const tokens = Object.fromEntries(
    TOKEN_ARMS.map((arm) => [
      arm,
      {
        meanTokens: mean(rows.map((r) => r.tokens[arm].tokens)),
        rootEvidenceRetained: rate((r) => r.tokens[arm].rootEvidenceRetained),
      },
    ]),
  ) as Record<Arm, { meanTokens: number; rootEvidenceRetained: number }>;
  const breakdown = (selected: BenchRow[]) => ({
    n: selected.length,
    top1: selected.length
      ? selected.filter((r) => r.top1Hit).length / selected.length
      : null,
  });
  return {
    n: rows.length,
    engineTop1: rate((r) => r.top1Hit),
    engineTop3: rate((r) => r.top3Hit),
    baselines,
    bestBaseline,
    baselineTop1: baselines[bestBaseline].top1,
    baselineTop3: baselines[bestBaseline].top3,
    kindAccuracy: rate((r) => r.kindHit),
    onsetErrorMin: mean(rows.map((r) => r.onsetErrorMin)),
    brier: mean(rows.map((r) => (r.confidence - Number(r.top1Hit)) ** 2)),
    meanConfidenceHits: hits.length
      ? mean(hits.map((r) => r.confidence))
      : null,
    meanConfidenceMisses: misses.length
      ? mean(misses.map((r) => r.confidence))
      : null,
    calibration,
    gate: {
      allowed: allowed.length,
      correct: correctAllowed.length,
      wrongAutoFix: allowed.length - correctAllowed.length,
      precision: allowed.length ? correctAllowed.length / allowed.length : null,
      recall: hits.length ? correctAllowed.length / hits.length : null,
    },
    tokens,
    meanNaiveTokens: tokens.rawDump.meanTokens,
    meanPackedTokens: tokens.packed.meanTokens,
    tokenReduction: tokens.templated.meanTokens
      ? 1 - tokens.packed.meanTokens / tokens.templated.meanTokens
      : 0,
    rootEvidenceRetained: rate((r) => r.rootEvidenceRetained),
    perKind: Object.fromEntries(
      [...new Set(rows.map((r) => r.kind))]
        .sort()
        .map((kind) => [kind, breakdown(rows.filter((r) => r.kind === kind))]),
    ),
    instrumentation: {
      instrumented: breakdown(rows.filter((r) => r.instrumentPeers)),
      uninstrumented: breakdown(rows.filter((r) => !r.instrumentPeers)),
    },
    ablations: Object.fromEntries(
      Object.keys(WEIGHTS).map((key) => [
        key,
        {
          top1: rate((r) => r.ablations[key]?.top1Hit ?? false),
          top3: rate((r) => r.ablations[key]?.top3Hit ?? false),
        },
      ]),
    ),
  };
}
export function shuffledControl(rows: BenchRow[], repetitions = 200) {
  const rng = mulberry32(70931),
    n = rows.length;
  const labels = rows.map((r) => r.trueComponent),
    counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  const scores: number[] = [];
  for (let run = 0; run < repetitions && n > 1; run++) {
    let indices: number[];
    do {
      indices = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
    } while (indices.some((v, i) => v === i));
    scores.push(
      mean(rows.map((r, i) => Number(r.engineTop1 === labels[indices[i]]))),
    );
  }
  const modal = developmentPrior()[0];
  return {
    repetitions,
    meanAccuracy: mean(scores),
    analyticChance:
      n > 1
        ? mean(
            rows.map(
              (r) =>
                ((counts.get(r.engineTop1) ?? 0) - Number(r.top1Hit)) / (n - 1),
            ),
          )
        : 0,
    constantModalPrediction: modal,
    constantModalAccuracy: n ? (counts.get(modal) ?? 0) / n : 0,
    constantModalShuffledAccuracy: n ? (counts.get(modal) ?? 0) / n : 0,
  };
}
export function runBench(seeds: readonly number[] = GAMEDAY_SEEDS) {
  const rows = seeds.map(evaluateScenario);
  return {
    schemaVersion: 2,
    description:
      "Measured on synthetic seed data; weights and generator frozen before evaluation.",
    seeds: [...seeds],
    rows,
    aggregates: aggregateRows(rows),
    controls: shuffledControl(rows),
  };
}
export type BenchResult = ReturnType<typeof runBench>;
export const scoreShuffled = (seeds: readonly number[]) =>
  shuffledControl(seeds.map(evaluateScenario)).meanAccuracy;
