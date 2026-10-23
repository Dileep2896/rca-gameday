import type { Ranking } from "../../engine/types";
import { percent } from "../format";
import { Icon } from "./Icon";
export function ConfidenceGate({ ranking }: { ranking: Ranking }) {
  const allowed = ranking.confidence >= 0.7;
  return (
    <section className="panel confidence">
      <div className="panel-head">
        <h2>Confidence gate</h2>
        <Icon name="lock" size={15} />
      </div>
      <div className="panel-pad">
        <div className="confidence-number">
          {percent(ranking.confidence, 0)}
          <span>confidence</span>
        </div>
        <div className="gate-track">
          <div style={{ width: `${ranking.confidence * 100}%` }} />
          <i style={{ left: "70%" }} />
        </div>
        <div className="gate-labels">
          <span>0</span>
          <span>PR threshold · 70%</span>
          <span>100</span>
        </div>
        <div className={`gate-decision ${allowed ? "allowed" : ""}`}>
          <Icon name={allowed ? "check" : "branch"} />
          <strong>{allowed ? "Auto-fix PR allowed" : "Route to human"}</strong>
        </div>
        <p className="muted">
          {allowed
            ? "Independent signals agree. The simulated gate permits a PR for review."
            : "The evidence is not decisive enough to permit an automatic fix PR."}
        </p>
        <div className="rule" />
        <div className="mini-row">
          <span>Evidence families</span>
          <span>Traces · logs · metrics · changes</span>
        </div>
        <p className="microcopy">
          Heuristic confidence, not a probability. This console never changes
          infrastructure.
        </p>
      </div>
    </section>
  );
}
