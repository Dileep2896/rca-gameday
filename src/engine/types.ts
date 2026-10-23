export const KINDS = [
  "bad_deploy",
  "slow_query",
  "n_plus_one",
  "dependency_timeout",
  "memory_leak",
  "config_change",
] as const;
export type FaultKind = (typeof KINDS)[number];
export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;
  service: string;
  name: string;
  kind: "server" | "client" | "internal";
  start: string;
  durationMs: number;
  status: "ok" | "error";
  attributes: Record<string, string | number>;
}
export interface LogRecord {
  ts: string;
  service: string;
  severity: "INFO" | "WARN" | "ERROR";
  body: string;
  traceId?: string;
  attributes: Record<string, string | number>;
}
export interface MetricPoint {
  ts: string;
  service: string;
  name: string;
  value: number;
}
export interface ChangeEvent {
  id: string;
  ts: string;
  component: string;
  type: "deploy" | "config";
  detail: string;
}
export interface Telemetry {
  window: { start: string; incidentStart: string; end: string };
  spans: Span[];
  logs: LogRecord[];
  metrics: MetricPoint[];
  changes: ChangeEvent[];
}
export interface Signals {
  errorOrigin: number;
  selfTimeRatio: number;
  fanoutRatio: number;
  newTemplates: number;
  templateSurge: number;
  metricShift: number;
  changeNearOnset: number;
}
export interface EvidenceRef {
  traceId?: string;
  id: string;
  type: "template" | "span" | "metric" | "change";
  component: string;
  text: string;
}
export interface Suspect {
  component: string;
  score: number;
  kind: FaultKind;
  role: "cause" | "symptom" | "bystander";
  signals: Signals;
  evidence: EvidenceRef[];
}
export interface Ranking {
  suspects: Suspect[];
  confidence: number;
  onset: string;
}
export const clamp = (n: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, n));
export const mean = (xs: number[]) =>
  xs.length
    ? [...xs].sort((a, b) => a - b).reduce((a, b) => a + b, 0) / xs.length
    : 0;
export function percentile(xs: number[], p = 0.95) {
  const a = [...xs].sort((x, y) => x - y);
  return a.length ? a[Math.max(0, Math.ceil(a.length * p) - 1)] : 0;
}
