import {
  clamp,
  mean,
  percentile,
  type EvidenceRef,
  type Signals,
  type Telemetry,
} from "./types";
import { analyzeTraces } from "./traces";
import { mineTemplates } from "./templates";
import { detectOnset, splitWindows } from "./windows";
export interface SignalRow {
  signals: Signals;
  evidence: EvidenceRef[];
  origins: number;
  propagated: number;
  errors: number;
}
export function extractSignals(t: Telemetry): Record<string, SignalRow> {
  const { baseline, incident } = splitWindows(t),
    before = analyzeTraces(baseline.spans),
    after = analyzeTraces(incident.spans);
  const components = new Set([
    ...Object.keys(before),
    ...Object.keys(after),
    ...t.metrics.map((m) => m.service),
    ...t.logs.map((l) => l.service),
    ...t.changes.map((c) => c.component),
  ]);
  const metricGroups = (points: Telemetry["metrics"]) => {
    const groups = new Map<string, number[]>();
    for (const p of points) {
      const key = p.service + "|" + p.name;
      const values = groups.get(key) ?? [];
      values.push(p.value);
      groups.set(key, values);
    }
    return groups;
  };
  const baseMetrics = metricGroups(baseline.metrics),
    incidentMetrics = metricGroups(incident.metrics);
  const totalOrigins = Object.values(after).reduce((n, s) => n + s.origins, 0);
  const onset = Date.parse(detectOnset(t));
  const result: Record<string, SignalRow> = {};
  const durationRatio =
    (Date.parse(t.window.incidentStart) - Date.parse(t.window.start)) /
    (Date.parse(t.window.end) - Date.parse(t.window.incidentStart));
  for (const component of components) {
    const b = before[component],
      a = after[component];
    const evidence: EvidenceRef[] = [];
    const bt = mineTemplates(
      baseline.logs.filter(
        (l) => l.service === component && l.severity !== "INFO",
      ),
    );
    const it = mineTemplates(
      incident.logs.filter(
        (l) => l.service === component && l.severity !== "INFO",
      ),
    );
    const old = new Map(bt.map((g) => [g.template, g]));
    const novel = it.filter((g) => !old.has(g.template));
    const surge = Math.max(
      0,
      ...it
        .filter((g) => old.has(g.template))
        .map(
          (g) =>
            (g.count + 1) / (old.get(g.template)!.count / durationRatio + 1),
        ),
    );
    for (const g of it.slice(0, 3))
      evidence.push({
        id: g.id,
        type: "template",
        component,
        text: `${g.template} · ${g.count} occurrences · example: ${g.examples[0]}`,
      });
    let metricShift = 0;
    const metrics = new Set(
      t.metrics.filter((m) => m.service === component).map((m) => m.name),
    );
    for (const name of metrics) {
      const bv = baseMetrics.get(component + "|" + name) ?? [],
        av = incidentMetrics.get(component + "|" + name) ?? [];
      const avg = mean(bv),
        sd = Math.sqrt(mean(bv.map((v) => (v - avg) ** 2)));
      const z =
        Math.abs(mean(av) - avg) / Math.max(sd, Math.abs(avg) * 0.03, 0.05);
      metricShift = Math.max(metricShift, clamp((z - 3) / 15));
      if (z > 3)
        evidence.push({
          id: `metric-${component}-${name}`,
          type: "metric",
          component,
          text: `${name}: baseline ${avg.toFixed(2)} → incident ${mean(av).toFixed(2)} (${z.toFixed(1)}σ)`,
        });
    }
    const signals: Signals = {
      errorOrigin: clamp((a?.origins ?? 0) / Math.max(1, totalOrigins)),
      selfTimeRatio: clamp(
        Math.log2(
          Math.max(
            1,
            percentile(a?.selfTimes ?? []) /
              Math.max(1, percentile(b?.selfTimes ?? [])),
          ),
        ) / 4,
      ),
      fanoutRatio: clamp(
        Math.log2(
          Math.max(
            1,
            mean(a?.fanouts ?? []) / Math.max(1, mean(b?.fanouts ?? [])),
          ),
        ) / 4,
      ),
      newTemplates: clamp(novel.reduce((n, g) => n + g.count, 0) / 60),
      templateSurge: clamp(Math.log2(Math.max(1, surge)) / 5),
      metricShift,
      changeNearOnset: 0,
    };
    const changes = t.changes.filter(
      (c) =>
        c.component === component &&
        Date.parse(c.ts) <= onset &&
        Date.parse(c.ts) >= onset - 600000,
    );
    if (Math.max(...Object.values(signals)) >= 0.2 && changes.length)
      signals.changeNearOnset = 1;
    for (const c of changes)
      evidence.push({
        id: c.id,
        type: "change",
        component,
        text: `${c.type} at ${c.ts}: ${c.detail}`,
      });
    for (const s of a?.exemplars.slice(0, 1) ?? [])
      evidence.push({
        id: s.spanId,
        traceId: s.traceId,
        type: "span",
        component,
        text: `${s.name}: ${s.durationMs.toFixed(0)}ms, ${s.status}; trace ${s.traceId}`,
      });
    result[component] = {
      signals,
      evidence,
      origins: a?.origins ?? 0,
      propagated: a?.propagated ?? 0,
      errors: a?.errors ?? 0,
    };
  }
  return result;
}
