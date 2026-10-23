import type { aggregateRows } from "../../gameday/score";
import { percent } from "../format";
export function CalibrationBars({
  data,
}: {
  data: ReturnType<typeof aggregateRows>["calibration"];
}) {
  return (
    <section className="panel calibration">
      <div className="panel-head">
        <h2>Does confidence match correctness?</h2>
      </div>
      <div className="panel-pad">
        <p className="muted">
          Observed hit rate within each confidence band. Empty bands are
          unscored.
        </p>
        {data.map((b) => (
          <div className="calibration-row" key={b.band}>
            <div>
              <code>{b.band}</code>
              <small>{b.n} incidents</small>
            </div>
            <div className="calibration-track">
              <i style={{ width: `${(b.hitRate ?? 0) * 100}%` }} />
              {b.meanConfidence !== null && (
                <span
                  title={`Mean confidence: ${percent(b.meanConfidence)}`}
                  style={{ left: `${b.meanConfidence * 100}%` }}
                />
              )}
            </div>
            <strong>{percent(b.hitRate, 0)}</strong>
          </div>
        ))}
        <div className="graph-key">
          <span>
            <i className="dot accent" />
            Actual hit rate
          </span>
          <span>│ Mean confidence</span>
        </div>
      </div>
    </section>
  );
}
