import { useMemo } from "react";
import type { Telemetry } from "../../engine/types";
import { timeline } from "../../engine/windows";
import { clockTime, percent } from "../format";
export function Timeline({
  telemetry,
  onset,
}: {
  telemetry: Telemetry;
  onset: string;
}) {
  const points = useMemo(() => timeline(telemetry), [telemetry]);
  const max = Math.max(1, ...points.map((p) => p.p95));
  const path = (key: "p95" | "errorRate") =>
    points
      .map(
        (p, i) =>
          `${i ? "L" : "M"}${(i / 44) * 960} ${68 - (p[key] / (key === "p95" ? max : 1)) * 54}`,
      )
      .join(" ");
  const x = (ts: string) =>
    ((Date.parse(ts) - Date.parse(telemetry.window.start)) / 60000 / 44) * 960;
  return (
    <div className="timeline">
      <div className="section-label">
        <span>
          INCIDENT WINDOW <span className="muted">/ 45 MINUTES</span>
        </span>
        <div className="inline-gap">
          <span className="danger">
            Error rate {percent(Math.max(...points.map((p) => p.errorRate)), 0)}
          </span>
          <span className="accent">p95 {(max / 1000).toFixed(2)}s</span>
        </div>
      </div>
      <svg
        viewBox="0 0 960 91"
        role="img"
        aria-label="Request error rate and p95 latency over the baseline and incident windows"
      >
        <rect
          x={x(telemetry.window.incidentStart)}
          y="4"
          width={960 - x(telemetry.window.incidentStart)}
          height="70"
          fill="var(--danger-soft)"
        />
        {[20, 45, 70].map((y) => (
          <line
            key={y}
            x1="0"
            x2="960"
            y1={y}
            y2={y}
            stroke="var(--line)"
            strokeDasharray="3 5"
          />
        ))}
        <path
          d={path("p95")}
          stroke="var(--accent)"
          strokeWidth="2"
          fill="none"
        />
        <path
          d={path("errorRate")}
          stroke="var(--danger)"
          strokeWidth="2"
          fill="none"
        />
        {telemetry.changes.map((c) => (
          <g key={c.id}>
            <title>
              {c.component}: {c.detail}
            </title>
            <line
              x1={x(c.ts)}
              x2={x(c.ts)}
              y1="7"
              y2="75"
              stroke="var(--warning)"
              strokeDasharray="3 4"
            />
            <text x={x(c.ts)} y="87" fill="var(--warning)" fontSize="11">
              ◇
            </text>
          </g>
        ))}
        <line
          x1={x(onset)}
          x2={x(onset)}
          y1="2"
          y2="75"
          stroke="var(--danger)"
        />
      </svg>
      <div className="timeline-times">
        <span>{clockTime(telemetry.window.start)} UTC</span>
        <span>30m baseline</span>
        <span className="danger">Onset {clockTime(onset)}</span>
        <span>{clockTime(telemetry.window.end)}</span>
      </div>
    </div>
  );
}
