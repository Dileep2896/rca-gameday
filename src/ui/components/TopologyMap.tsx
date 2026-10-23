import { COMPONENTS, EDGES } from "../../gameday/topology";
import type { Ranking, Telemetry } from "../../engine/types";
const desktopPositions: Record<string, [number, number]> = {
  web: [80, 160],
  gateway: [240, 160],
  checkout: [410, 160],
  payments: [590, 55],
  inventory: [590, 160],
  cart: [590, 265],
  postgres: [790, 160],
  redis: [790, 265],
  "card-processor": [790, 55],
  users: [240, 290],
};
const mobilePositions: Record<string, [number, number]> = {
  web: [85, 45],
  gateway: [85, 135],
  users: [265, 135],
  checkout: [85, 235],
  inventory: [265, 235],
  payments: [85, 335],
  postgres: [265, 335],
  "card-processor": [85, 435],
  cart: [265, 435],
  redis: [265, 535],
};
export function TopologyMap({
  ranking,
  telemetry,
  selected,
  onSelect,
}: {
  ranking: Ranking;
  telemetry: Telemetry;
  selected: string;
  onSelect: (s: string) => void;
}) {
  return (
    <div className="topology-wrap">
      {[false, true].map((mobile) => {
        const positions = mobile ? mobilePositions : desktopPositions;
        return (
          <svg
            key={String(mobile)}
            className={`topology ${mobile ? "mobile-graph" : "desktop-graph"}`}
            viewBox={mobile ? "0 0 350 590" : "0 0 900 355"}
            role="group"
            aria-label="Service topology; select a component to inspect its evidence"
          >
            <defs>
              <pattern
                id={mobile ? "mobile-dots" : "dots"}
                width="18"
                height="18"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="1" cy="1" r=".7" fill="var(--line)" />
              </pattern>
            </defs>
            <rect
              width={mobile ? 350 : 900}
              height={mobile ? 590 : 355}
              fill={mobile ? "url(#mobile-dots)" : "url(#dots)"}
            />
            {EDGES.map(([a, b]) => {
              const [x, y] = positions[a],
                [tx, ty] = positions[b];
              return (
                <path
                  className="graph-edge"
                  key={a + b}
                  d={
                    x === tx
                      ? `M${x} ${y + 27} L${tx} ${ty - 27}`
                      : `M${x + 64} ${y} C${(x + tx) / 2} ${y},${(x + tx) / 2} ${ty},${tx - 64} ${ty}`
                  }
                />
              );
            })}
            {Object.entries(positions).map(([name, [x, y]]) => {
              const suspect = ranking.suspects.find(
                  (s) => s.component === name,
                ),
                isTop = ranking.suspects[0]?.component === name;
              const changed = telemetry.changes.some(
                (c) => c.component === name,
              );
              const color = isTop
                ? "var(--accent)"
                : suspect?.role === "symptom"
                  ? "var(--danger)"
                  : "var(--muted)";
              return (
                <g
                  key={name}
                  role="button"
                  tabIndex={0}
                  aria-label={`Inspect ${name}`}
                  onClick={() => onSelect(name)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(name);
                    }
                  }}
                  className={`graph-node ${name === selected ? "selected" : ""}`}
                  transform={`translate(${x},${y})`}
                >
                  <rect
                    x="-64"
                    y="-27"
                    width="128"
                    height="54"
                    rx="6"
                    fill="var(--panel)"
                    stroke={color}
                    strokeWidth={isTop ? 2 : 1}
                  />
                  <circle cx="-48" cy="0" r="3" fill={color} />
                  <text x="4" y="4" textAnchor="middle" className="node-name">
                    {name}
                  </text>
                  {isTop ? (
                    <g>
                      <rect
                        x="-30"
                        y="-48"
                        width="60"
                        height="17"
                        rx="3"
                        fill="var(--accent-soft)"
                      />
                      <text
                        y="-36"
                        textAnchor="middle"
                        fill="var(--accent)"
                        className="node-badge"
                      >
                        cause?
                      </text>
                    </g>
                  ) : suspect?.role === "symptom" ? (
                    <text
                      y="-37"
                      textAnchor="middle"
                      fill="var(--danger)"
                      className="node-badge"
                    >
                      symptom
                    </text>
                  ) : null}
                  {changed && (
                    <text
                      y="43"
                      textAnchor="middle"
                      fill="var(--warning)"
                      className="node-badge"
                    >
                      ◇ changed
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        );
      })}
      <div className="graph-key">
        <span>
          <i className="dot accent" />
          Leading suspect
        </span>
        <span>
          <i className="dot danger" />
          Propagated error
        </span>
        <span>◇ Recent change</span>
        <span className="muted">{COMPONENTS.length} incident components</span>
      </div>
    </div>
  );
}
