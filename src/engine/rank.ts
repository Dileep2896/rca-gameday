import { extractSignals } from "./signals";
import { detectOnset } from "./windows";
import {
  clamp,
  type FaultKind,
  type Ranking,
  type Signals,
  type Suspect,
  type Telemetry,
} from "./types";
// Fixed before evaluating held-out seeds; development fixtures and seeds only.
export const WEIGHTS: Signals = {
  errorOrigin: 0.18,
  selfTimeRatio: 0.32,
  fanoutRatio: 0.3,
  newTemplates: 0.06,
  templateSurge: 0.01,
  metricShift: 0.09,
  changeNearOnset: 0.04,
};
function guess(s: Signals, text: string): FaultKind {
  if (s.fanoutRatio > 0.35) return "n_plus_one";
  if (/container.memory.usage/.test(text) && s.metricShift > 0.4)
    return "memory_leak";
  if (/pool exhausted|max number of clients|connection pool limit/.test(text))
    return "config_change";
  if (s.selfTimeRatio > 0.35 && /postgres|SELECT/.test(text))
    return "slow_query";
  if (s.selfTimeRatio > 0.35 && s.errorOrigin > 0.1)
    return "dependency_timeout";
  return "bad_deploy";
}
export function rankSuspects(t: Telemetry): Ranking {
  const rows = extractSignals(t);
  const suspects: Suspect[] = Object.entries(rows).map(([component, row]) => ({
    component,
    score: Object.entries(WEIGHTS).reduce(
      (n, [key, weight]) => n + weight * row.signals[key as keyof Signals],
      0,
    ),
    kind: guess(
      row.signals,
      component + " " + row.evidence.map((e) => e.text).join(" "),
    ),
    role:
      row.origins > row.propagated && row.origins > 0
        ? "cause"
        : row.propagated > row.errors / 2
          ? "symptom"
          : "bystander",
    signals: row.signals,
    evidence: row.evidence,
  }));
  suspects.sort(
    (a, b) => b.score - a.score || a.component.localeCompare(b.component),
  );
  const top = suspects[0];
  let confidence = 0;
  if (top && top.score > 0) {
    top.role = "cause";
    const margin = clamp(1 - (suspects[1]?.score ?? 0) / top.score);
    const s = top.signals;
    const families = [
      Math.max(s.errorOrigin, s.selfTimeRatio, s.fanoutRatio),
      Math.max(s.newTemplates, s.templateSurge),
      s.metricShift,
      s.changeNearOnset,
    ].filter((v) => v >= 0.2).length;
    confidence = clamp(0.65 * margin + 0.35 * Math.min(families / 3, 1));
  }
  return { suspects, confidence, onset: detectOnset(t) };
}
