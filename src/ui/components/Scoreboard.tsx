import type { BaselineName } from "../../engine/baseline";
import { Link } from "react-router-dom";
import type { BenchRow } from "../../gameday/score";
import { number, percent } from "../format";
export function Scoreboard({
  rows,
  baseline,
}: {
  rows: BenchRow[];
  baseline: BaselineName;
}) {
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      aria-label="Scrollable scenario results"
    >
      <table>
        <thead>
          <tr>
            <th>INCIDENT</th>
            <th>ENGINE TOP-1</th>
            <th>TOP-3</th>
            <th>BEST BASELINE · {baseline}</th>
            <th>CONFIDENCE</th>
            <th>PR GATE</th>
            <th>TOKENS · TEMPLATED → PACKED</th>
            <th>RESULT</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.seed}>
              <td>
                <Link to={`/?seed=${r.seed}`}>#{r.seed} ↗</Link>
              </td>
              <td>
                <code>{r.engineTop1}</code>
                <small className="table-truth">truth: {r.trueComponent}</small>
              </td>
              <td>
                <span className={r.top3Hit ? "accent" : "danger"}>
                  {r.top3Hit ? "Hit" : "Miss"}
                </span>
              </td>
              <td>
                <code>{r.baselines[baseline].top1}</code>
                <span
                  className={`table-stamp ${r.baselines[baseline].top1Hit ? "accent" : "muted"}`}
                >
                  {r.baselines[baseline].top1Hit ? "hit" : "miss"}
                </span>
              </td>
              <td>
                <code>{percent(r.confidence, 0)}</code>
                <span className="table-confidence">
                  <i style={{ width: `${r.confidence * 100}%` }} />
                </span>
              </td>
              <td>
                <span className={`tag ${r.gateAllowed ? "teal" : "amber"}`}>
                  {r.gateAllowed ? "Allowed" : "Human"}
                </span>
              </td>
              <td>
                <code className="muted">
                  {number(r.tokens.templated.tokens)}
                </code>
                <span className="muted"> → </span>
                <code>{number(r.packedTokens)}</code>
              </td>
              <td>
                <span className={`tag ${r.top1Hit ? "teal" : "red"}`}>
                  {r.top1Hit ? "HIT" : "MISS"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <p className="empty-state">Preparing the first incident…</p>
      )}
    </div>
  );
}
