import type { FaultKind, Span, Telemetry } from "../engine/types";
import type { AnswerKey } from "./answer";
import { COMPONENTS, PEERS } from "./topology";
import { mulberry32 } from "./rng";
import { kindForSeed } from "./suites";
const ALLOWED: Record<FaultKind, string[]> = {
  bad_deploy: [
    "checkout",
    "payments",
    "inventory",
    "cart",
    "gateway",
    "users",
    "web",
  ],
  slow_query: ["postgres"],
  n_plus_one: ["inventory", "cart", "checkout"],
  dependency_timeout: ["card-processor"],
  memory_leak: ["cart", "inventory", "payments", "gateway", "users"],
  config_change: ["redis", "cart", "checkout", "payments"],
};
export const GENERATOR_PARAMETERS = {
  version: 2,
  requestsPerMinute: 8,
  localErrorRate: 0.006,
  intensityMin: 0.25,
  intensityMax: 1,
  missingPeersRate: 0.18,
  latencySpikeRate: 0.035,
  metricBlipRate: 0.025,
  confoundersMin: 1,
  confoundersMax: 3,
};
export const SHIFT_PARAMETERS = {
  ...GENERATOR_PARAMETERS,
  requestsPerMinute: 5,
  localErrorRate: 0.01,
  latencySpikeRate: 0.06,
  metricBlipRate: 0.04,
  intensityMax: 0.7,
};
export const parametersForSeed = (seed: number) =>
  seed >= 2001 && seed <= 2018 ? SHIFT_PARAMETERS : GENERATOR_PARAMETERS;
const WORDING: Record<FaultKind, string[]> = {
  bad_deploy: [
    "TypeError: missing item field",
    "handler exception: invalid response shape",
    "request rejected: incompatible payload",
  ],
  slow_query: [
    "query exceeded execution deadline",
    "database statement took too long",
    "slow database operation detected",
  ],
  n_plus_one: [
    "request exhausted query budget",
    "repeated fetch exceeded deadline",
    "too many sequential lookups",
  ],
  dependency_timeout: [
    "remote call deadline exceeded",
    "upstream connection timed out",
    "dependency response unavailable",
  ],
  memory_leak: [
    "connection refused by process",
    "allocation failed under memory pressure",
    "worker unavailable during restart",
  ],
  config_change: [
    "connection pool exhausted",
    "client limit reached",
    "connection acquisition queue full",
  ],
};
const START = Date.UTC(2026, 0, 15, 10, 0);
const iso = (ms: number) => new Date(ms).toISOString();
export function generateScenario(
  seed: number,
  kind: FaultKind = kindForSeed(seed),
): { telemetry: Telemetry; answer: AnswerKey } {
  const params = parametersForSeed(seed);
  const rng = mulberry32(seed),
    pick = <T>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
  const component = pick(ALLOWED[kind]);
  const onsetMinute = 30 + Math.floor(rng() * 3),
    onset = iso(START + onsetMinute * 60000);
  // Some installations lack dependency instrumentation. This creates unrecoverable ambiguity.
  const instrumentPeers =
    mulberry32(seed ^ 0x70656572)() > params.missingPeersRate;
  const intensity =
    params.intensityMin + rng() * (params.intensityMax - params.intensityMin);
  const faultMessage = pick(WORDING[kind]);
  const statement = pick([
    "SELECT sku, stock FROM products WHERE sku = ?",
    "SELECT total FROM orders WHERE account_id = ?",
    "SELECT available FROM warehouse WHERE item_id = ?",
  ]);
  const t: Telemetry = {
    window: {
      start: iso(START),
      incidentStart: iso(START + 30 * 60000),
      end: iso(START + 45 * 60000),
    },
    spans: [],
    logs: [],
    metrics: [],
    changes: [],
  };
  let serial = 0;
  const id = () => (++serial).toString(16).padStart(16, "0");
  const log = (
    ts: string,
    service: string,
    severity: "INFO" | "WARN" | "ERROR",
    body: string,
    traceId = "",
  ) =>
    t.logs.push({
      ts,
      service,
      severity,
      body,
      traceId,
      attributes: {
        "deployment.environment": "simulation",
        "service.version": "1.0",
      },
    });
  const change = (target: string, type: "deploy" | "config", before: number) =>
    t.changes.push({
      id: `chg-${id()}`,
      ts: iso(Date.parse(onset) - before * 60000),
      component: target,
      type,
      detail:
        type === "deploy"
          ? `release ${Math.floor(100 + rng() * 800)} rolled out`
          : "connection pool limit updated",
    });
  if (["bad_deploy", "n_plus_one"].includes(kind))
    change(component, "deploy", 2 + Math.floor(rng() * 3));
  if (kind === "config_change")
    change(component, "config", 1 + Math.floor(rng() * 3));
  const healthy = COMPONENTS.filter((c) => c !== component && !PEERS.has(c));
  change(pick(healthy), "deploy", 2 + Math.floor(rng() * 7));
  // One mandatory decoy deploy plus zero to two independently seeded confounders.
  const choices = [
    "slowdown",
    "oldDeploy",
    "backoff",
    "noisyDependency",
    "benignTemplate",
  ];
  const confounders = new Set<string>();
  const extra = Math.floor(
    rng() * (params.confoundersMax - params.confoundersMin + 1),
  );
  for (let i = 0; i < extra; i++)
    confounders.add(choices.splice(Math.floor(rng() * choices.length), 1)[0]);
  const slowService = pick(healthy),
    slowStart = onsetMinute + Math.floor(rng() * 3),
    slowFactor = 1.5 + rng() * 1.5;
  const slowEnd = slowStart + 3 + Math.floor(rng() * 4);
  const symptom = pick(["gateway", "checkout"].filter((c) => c !== component));
  const noisyService = pick(
    COMPONENTS.filter((c) => c !== component && c !== "web"),
  );
  const benignService = pick(healthy);
  if (confounders.has("oldDeploy"))
    change(component, "deploy", 20 + Math.floor(rng() * 21));
  for (let minute = 0; minute < 45; minute++) {
    const active = minute >= onsetMinute,
      ts = iso(START + minute * 60000);
    for (const service of COMPONENTS) {
      const affected = active && service === component;
      const memory = kind === "memory_leak" && affected;
      const values: Record<string, number> = {
        "container.memory.usage":
          180 +
          rng() * 40 +
          (rng() < params.metricBlipRate ? rng() * 180 : 0) +
          (memory ? (minute - onsetMinute) * intensity * 36 : 0),
        "container.restarts": memory
          ? Math.floor((minute - onsetMinute) / 4)
          : 0,
        "container.cpu.utilization":
          0.14 +
          rng() * 0.07 +
          (rng() < params.metricBlipRate ? rng() * 0.7 : 0),
        "connection.pool.usage":
          0.2 +
          rng() * 0.12 +
          (rng() < params.metricBlipRate ? 0.4 : 0) +
          (affected && kind === "config_change" ? 0.7 : 0),
      };
      for (const [name, value] of Object.entries(values))
        t.metrics.push({
          ts,
          service,
          name,
          value: Math.round(value * 1000) / 1000,
        });
      if (rng() < 0.12)
        log(
          ts,
          service,
          "WARN",
          `retry scheduled after ${Math.floor(20 + rng() * 50)}ms`,
        );
    }
    if (confounders.has("noisyDependency"))
      for (let n = 0; n < (active ? 3 : 2); n++)
        log(
          ts,
          noisyService,
          "ERROR",
          "optional cache refresh failed; serving cached response",
        );
    if (active && confounders.has("benignTemplate"))
      log(
        ts,
        benignService,
        "WARN",
        "feature flag fallback selected; request served normally",
      );
    for (const route of ["/checkout", "/cart", "/product/:id", "/login"])
      for (let request = 0; request < params.requestsPerMinute; request++) {
        const traceId = `${(seed >>> 0).toString(16).padStart(16, "0")}${id()}`;
        const start =
          START +
          minute * 60000 +
          request * Math.floor(58000 / params.requestsPerMinute) +
          Math.floor(rng() * 200);
        const affected = active && rng() < intensity;
        const requestSpans: Span[] = [];
        function walk(
          service: string,
          parent: string | null,
          stamp: number,
          caller = "",
        ): Span {
          const peer = PEERS.has(service),
            spanId = id();
          let self = peer ? 15 + rng() * 12 : 5 + rng() * 9;
          if (service === "card-processor") self = 70 + rng() * 40;
          self *= 0.7 + rng() * 0.8;
          if (rng() < params.latencySpikeRate) self *= 2 + rng() * 3;
          if (
            confounders.has("slowdown") &&
            service === slowService &&
            minute >= slowStart &&
            minute < slowEnd
          )
            self *= slowFactor;
          const fault = affected && service === component;
          let localError = rng() < params.localErrorRate;
          if (fault) {
            if (kind === "slow_query") self *= 8 + rng() * 7;
            if (kind === "dependency_timeout") {
              self = 3000 + rng() * 2000;
              localError = true;
            }
            if (kind === "bad_deploy") {
              self += 20;
              localError = true;
            }
            if (kind === "memory_leak" && (minute - onsetMinute) % 4 === 3) {
              self += 100;
              localError = true;
            }
            if (kind === "config_change") {
              self += 250;
              localError = true;
            }
          }
          let children: string[] = [];
          if (service === "web") children = ["gateway"];
          if (service === "gateway")
            children = route === "/login" ? ["users"] : ["checkout", "users"];
          if (service === "checkout")
            children =
              route === "/checkout"
                ? ["payments", "inventory", "cart"]
                : route === "/cart"
                  ? ["cart"]
                  : ["inventory"];
          if (service === "inventory") children = ["postgres"];
          if (service === "cart") children = ["redis"];
          if (service === "payments") children = ["card-processor"];
          if (fault && kind === "n_plus_one")
            children = Array.from(
              { length: 10 + Math.floor(rng() * 21) },
              () => children[0] ?? "inventory",
            );
          let cursor = stamp + self / 2;
          const childSpans = children.map((child) => {
            const c = walk(child, spanId, cursor, service);
            cursor += c.durationMs;
            return c;
          });
          if (active && confounders.has("backoff") && service === symptom) {
            // Retry/backoff overhead scales with actual downstream failures.
            const overhead =
              childSpans.filter((c) => c.status === "error").length *
              (40 + rng() * 160);
            self += overhead;
            cursor += overhead / 2;
          }
          const durationMs =
            Math.round((cursor - stamp + self / 2) * 100) / 100;
          const timeout =
            affected &&
            ["slow_query", "n_plus_one"].includes(kind) &&
            ["web", "gateway"].includes(service) &&
            durationMs > 260;
          const error =
            localError ||
            childSpans.some((c) => c.status === "error") ||
            timeout;
          const s: Span = {
            traceId,
            spanId,
            parentSpanId: parent,
            service: peer ? caller : service,
            name: peer ? `call ${service}` : `HTTP ${route}`,
            kind: peer ? "client" : "server",
            start: iso(stamp),
            durationMs,
            status: error ? "error" : "ok",
            attributes: {
              "http.route": route,
              "http.status_code": error ? (timeout ? 504 : 502) : 200,
              "db.system": service === "postgres" ? "postgresql" : "",
              "db.statement": service === "postgres" ? statement : "",
              "peer.service": peer ? service : "",
            },
          };
          if (!peer || instrumentPeers) requestSpans.push(s);
          if (error && (!peer || instrumentPeers)) {
            const body = fault
              ? faultMessage
              : localError
                ? pick([
                    "optional lookup failed; retry later",
                    "transient worker error",
                    "cache refresh failed; fallback active",
                  ])
                : pick([
                    `upstream request failed after ${Math.round(durationMs)}ms`,
                    `downstream returned an error after ${Math.round(durationMs)}ms`,
                    "request could not complete: dependency failure",
                  ]);
            log(s.start, service, "ERROR", body, traceId);
          }
          return s;
        }
        walk("web", null, start);
        t.spans.push(...requestSpans);
        if (rng() < 0.06)
          log(
            iso(start),
            "users",
            "INFO",
            `session accepted for ${Math.floor(rng() * 9999)}`,
            traceId,
          );
      }
  }
  t.spans.sort(
    (a, b) =>
      a.start.localeCompare(b.start) || a.spanId.localeCompare(b.spanId),
  );
  t.logs.sort((a, b) => a.ts.localeCompare(b.ts));
  t.changes.sort((a, b) => a.ts.localeCompare(b.ts));
  return {
    telemetry: t,
    answer: {
      instrumentPeers,
      rootComponent: component,
      kind,
      onset,
      note: `A primary ${kind.replaceAll("_", " ")} with background noise and concurrent confounders affected ${component}. ${instrumentPeers ? "Dependency spans were available." : "Dependency instrumentation was unavailable; callers retain their elapsed time."}`,
    },
  };
}
