import { percentile, type Telemetry } from "./types";
import { detectOnset, splitWindows } from "./windows";
import { analyzeTraces, componentOf } from "./traces";
export function loudestComponent(t: Telemetry): string[] {
  const counts = new Map<string, number>();
  for (const s of t.spans) counts.set(componentOf(s), 0);
  for (const l of splitWindows(t).incident.logs)
    if (l.severity === "ERROR")
      counts.set(l.service, (counts.get(l.service) ?? 0) + 1);
  return [...counts]
    .sort(([a, n], [b, m]) => m - n || a.localeCompare(b))
    .map(([name]) => name);
}

export const BASELINE_NAMES = [
  "loudest",
  "deepestError",
  "slowestSelfTime",
  "recentChange",
  "prior",
] as const;
export type BaselineName = (typeof BASELINE_NAMES)[number];
export function baselineRankings(t: Telemetry, prior: readonly string[]) {
  const loudest = loudestComponent(t);
  const { baseline, incident } = splitWindows(t);
  const before = analyzeTraces(baseline.spans),
    after = analyzeTraces(incident.spans);
  const components = [...new Set([...loudest, ...Object.keys(after)])];
  const order = (value: (c: string) => number) =>
    [...components].sort((a, b) => value(b) - value(a) || a.localeCompare(b));
  const onset = Date.parse(detectOnset(t));
  const changes = t.changes
    .filter((c) => Date.parse(c.ts) <= onset)
    .sort(
      (a, b) =>
        Date.parse(b.ts) - Date.parse(a.ts) ||
        a.component.localeCompare(b.component),
    );
  return {
    loudest,
    deepestError: order((c) => after[c]?.origins ?? 0),
    slowestSelfTime: order(
      (c) =>
        percentile(after[c]?.selfTimes ?? []) /
        Math.max(1, percentile(before[c]?.selfTimes ?? [])),
    ),
    recentChange: [
      ...new Set([...changes.map((c) => c.component), ...loudest]),
    ],
    prior: [...prior],
  };
}
