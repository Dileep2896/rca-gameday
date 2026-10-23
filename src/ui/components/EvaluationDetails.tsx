import type { aggregateRows, BenchRow } from "../../gameday/score";
import { percent, number } from "../format";
import { Link } from "react-router-dom";
type Aggregates = Omit<ReturnType<typeof aggregateRows>, "bestBaseline"> & {
  bestBaseline: string;
};
function Table({
  title,
  headers,
  rows,
}: {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}) {
  return (
    <section className="panel scoreboard">
      <div className="panel-head">
        <h2>{title}</h2>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export function EvaluationDetails({
  aggregates: a,
  rows,
  title = "Standard suite",
}: {
  aggregates: Aggregates;
  rows: BenchRow[];
  title?: string;
}) {
  return (
    <>
      <Table
        title={`${title} · predictors`}
        headers={["Predictor", "Top-1", "Top-3"]}
        rows={[
          ["Engine", percent(a.engineTop1), percent(a.engineTop3)],
          ...Object.entries(a.baselines).map(([name, b]) => [
            name + (name === a.bestBaseline ? " · best baseline" : ""),
            percent(b.top1),
            percent(b.top3),
          ]),
        ]}
      />
      <Table
        title="Evidence cost and retention"
        headers={["Arm", "Mean tokens", "Root evidence retained"]}
        rows={Object.entries(a.tokens).map(([name, arm]) => [
          name === "rawDump" ? "rawDump · dump everything" : name,
          number(arm.meanTokens),
          percent(arm.rootEvidenceRetained),
        ])}
      />
      <p className="bench-footnote">
        Reduction is packed vs templated. Truncated uses the same 1,200-token
        budget. Retention requires an actual root-component evidence item; a
        ranking summary does not count.
      </p>
      <Table
        title="Diagnosis and confidence"
        headers={["Measure", "Result"]}
        rows={[
          ["Kind accuracy", percent(a.kindAccuracy)],
          ["Mean absolute onset error", `${a.onsetErrorMin.toFixed(2)} min`],
          ["Brier score", a.brier.toFixed(4)],
          [
            "Mean confidence · hits / misses",
            `${percent(a.meanConfidenceHits)} / ${percent(a.meanConfidenceMisses)}`,
          ],
          [
            "Gate precision / recall",
            `${percent(a.gate.precision)} / ${percent(a.gate.recall)}`,
          ],
          [
            "Wrong auto-fixes / allowed",
            `${a.gate.wrongAutoFix} / ${a.gate.allowed}`,
          ],
        ]}
      />
      <Table
        title="Fault and instrumentation breakdown"
        headers={["Group", "Incidents", "Engine top-1"]}
        rows={[
          ...Object.entries(a.perKind),
          ...Object.entries(a.instrumentation),
        ].map(([name, b]) => [name, b.n, percent(b.top1)])}
      />
      <Table
        title="Single-signal ablations"
        headers={["Signal alone", "Top-1", "Top-3"]}
        rows={Object.entries(a.ablations).map(([name, b]) => [
          name,
          percent(b.top1),
          percent(b.top3),
        ])}
      />
      <section className="panel">
        <div className="panel-head">
          <h2>{title} · misses</h2>
        </div>
        <div className="panel-pad">
          {rows.filter((r) => !r.top1Hit).length ? (
            rows
              .filter((r) => !r.top1Hit)
              .map((r) => (
                <p key={r.seed}>
                  <Link to={`/?seed=${r.seed}`}>#{r.seed} ↗</Link> · predicted{" "}
                  {r.engineTop1}; truth {r.trueComponent} · {r.kind} ·{" "}
                  {percent(r.confidence)} confidence
                  {r.gateAllowed ? " · WRONG AUTO-FIX" : " · human review"}
                </p>
              ))
          ) : (
            <p>No misses in this run.</p>
          )}
        </div>
      </section>
    </>
  );
}
