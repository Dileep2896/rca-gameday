import { mean, percentile, type Telemetry } from "./types";
export const inWindow = (ts: string, start: string, end: string) =>
  Date.parse(ts) >= Date.parse(start) && Date.parse(ts) < Date.parse(end);
function slice(t: Telemetry, start: string, end: string): Telemetry {
  return {
    ...t,
    spans: t.spans.filter((s) => inWindow(s.start, start, end)),
    logs: t.logs.filter((l) => inWindow(l.ts, start, end)),
    metrics: t.metrics.filter((m) => inWindow(m.ts, start, end)),
    changes: t.changes.filter((c) => inWindow(c.ts, start, end)),
  };
}
export function splitWindows(t: Telemetry) {
  return {
    baseline: slice(t, t.window.start, t.window.incidentStart),
    incident: slice(t, t.window.incidentStart, t.window.end),
  };
}
export interface MinutePoint {
  ts: string;
  errorRate: number;
  p95: number;
}
export function timeline(t: Telemetry): MinutePoint[] {
  const buckets = new Map<number, { durations: number[]; errors: number }>();
  const requests = t.spans.filter((s) => !s.parentSpanId);
  for (const s of requests) {
    const minute = Math.floor(Date.parse(s.start) / 60000);
    const b = buckets.get(minute) ?? { durations: [], errors: 0 };
    b.durations.push(s.durationMs);
    b.errors += Number(s.status === "error");
    buckets.set(minute, b);
  }
  const points: MinutePoint[] = [];
  for (
    let ts = Date.parse(t.window.start);
    ts < Date.parse(t.window.end);
    ts += 60000
  ) {
    const b = buckets.get(Math.floor(ts / 60000));
    points.push({
      ts: new Date(ts).toISOString(),
      errorRate: b ? b.errors / b.durations.length : 0,
      p95: percentile(b?.durations ?? []),
    });
  }
  return points;
}
export function detectOnset(t: Telemetry): string {
  const points = timeline(t),
    base = points.filter(
      (p) => Date.parse(p.ts) < Date.parse(t.window.incidentStart),
    );
  const threshold = (name: "errorRate" | "p95") => {
    const values = base.map((p) => p[name]),
      avg = mean(values);
    return (
      avg +
      3 *
        Math.max(
          Math.sqrt(mean(values.map((n) => (n - avg) ** 2))),
          name === "p95" ? 5 : 0.01,
        )
    );
  };
  return (
    points.find(
      (p) =>
        Date.parse(p.ts) >= Date.parse(t.window.incidentStart) &&
        (p.errorRate > threshold("errorRate") || p.p95 > threshold("p95")),
    )?.ts ?? t.window.incidentStart
  );
}

// Alert copy comes exclusively from observed edge telemetry.
export function alertHeadline(t: Telemetry): string {
  const { baseline, incident } = splitWindows(t);
  const edges = incident.spans.filter((s) => !s.parentSpanId);
  const routes = [
    ...new Set(edges.map((s) => String(s.attributes["http.route"]))),
  ].sort();
  const rows = routes.map((route) => {
    const spans = edges.filter((s) => s.attributes["http.route"] === route);
    const base = baseline.spans.filter(
      (s) => !s.parentSpanId && s.attributes["http.route"] === route,
    );
    const errorRate = mean(
      spans.map((s) => Number(Number(s.attributes["http.status_code"]) >= 500)),
    );
    const errorDelta =
      errorRate -
      mean(
        base.map((s) =>
          Number(Number(s.attributes["http.status_code"]) >= 500),
        ),
      );
    const p95 = percentile(spans.map((s) => s.durationMs));
    const ratio = p95 / Math.max(1, percentile(base.map((s) => s.durationMs)));
    return { route, errorRate, errorDelta, p95, ratio };
  });
  const errors = [...rows].sort((a, b) => b.errorDelta - a.errorDelta)[0];
  if (errors && errors.errorDelta > 0.1)
    return `High 5xx on ${errors.route} (${Math.round(errors.errorRate * 100)}%)`;
  const slow = [...rows].sort((a, b) => b.ratio - a.ratio)[0];
  return slow
    ? `p95 latency on ${slow.route}: ${(slow.p95 / 1000).toFixed(2)} s (${slow.ratio.toFixed(1)}× baseline)`
    : "Insufficient edge telemetry";
}
