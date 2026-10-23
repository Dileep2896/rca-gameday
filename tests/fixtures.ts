import type { Span, Telemetry } from "../src/engine/types";
export const at = (minute: number) =>
  new Date(Date.UTC(2026, 0, 15, 10, minute)).toISOString();
export function span(
  id: string,
  service: string,
  parentSpanId: string | null = null,
  durationMs = 100,
  start = at(31),
  status: "ok" | "error" = "error",
  peer = "",
): Span {
  return {
    traceId: "trace-a",
    spanId: id,
    parentSpanId,
    service,
    name: "request",
    kind: peer ? "client" : "server",
    start,
    durationMs,
    status,
    attributes: {
      "http.route": "/checkout",
      "http.status_code": status === "error" ? 500 : 200,
      "db.system": peer === "postgres" ? "postgresql" : "",
      "db.statement": "",
      "peer.service": peer,
    },
  };
}
export function emptyTelemetry(): Telemetry {
  return {
    window: { start: at(0), incidentStart: at(30), end: at(45) },
    spans: [],
    logs: [],
    metrics: [],
    changes: [],
  };
}
export function slowFixture(): Telemetry {
  const t = emptyTelemetry();
  for (let i = 0; i < 45; i++) {
    const incident = i >= 30;
    const duration = incident ? 2000 : 100;
    const status = incident ? "error" : "ok";
    const traceId = `trace-${i}`;
    const chain = [
      span(`${i}-w`, "web", null, duration + 30, at(i), status),
      span(`${i}-g`, "gateway", `${i}-w`, duration + 20, at(i), status),
      span(`${i}-i`, "inventory", `${i}-g`, duration + 10, at(i), status),
      span(
        `${i}-p`,
        "inventory",
        `${i}-i`,
        duration,
        at(i),
        status,
        "postgres",
      ),
    ];
    t.spans.push(...chain.map((s) => ({ ...s, traceId })));
    if (incident)
      for (const service of ["web", "web", "web", "gateway", "inventory"])
        t.logs.push({
          ts: at(i),
          service,
          severity: "ERROR",
          body: "request failed after 2000ms",
          traceId,
          attributes: {},
        });
  }
  return t;
}
