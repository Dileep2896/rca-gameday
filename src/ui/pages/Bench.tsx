import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import saved from "../../../bench-results.json";
import {
  aggregateRows,
  evaluateScenario,
  type BenchRow,
} from "../../gameday/score";
import { GAMEDAY_SEEDS } from "../../gameday/suites";
import { EvaluationDetails } from "../components/EvaluationDetails";
import { Scoreboard } from "../components/Scoreboard";
import { CalibrationBars } from "../components/CalibrationBars";
import { Icon } from "../components/Icon";
import { number, percent } from "../format";
export default function Bench() {
  const [rows, setRows] = useState<BenchRow[]>(saved.rows),
    [running, setRunning] = useState(false),
    [error, setError] = useState(""),
    [rerun, setRerun] = useState(false);
  const aggregates = useMemo(() => aggregateRows(rows), [rows]);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      try {
        const row = evaluateScenario(GAMEDAY_SEEDS[rows.length]);
        setRows((prev) => [...prev, row]);
        if (rows.length + 1 === GAMEDAY_SEEDS.length) setRunning(false);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "The benchmark could not complete.",
        );
        setRunning(false);
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [running, rows.length]);
  const run = () => {
    setRows([]);
    setError("");
    setRerun(true);
    setRunning(true);
  };
  return (
    <main className="bench-page">
      <div className="breadcrumb">
        Evaluation <span>/</span> Held-out suite
      </div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MEASURE BEFORE YOU TRUST</div>
          <h1>
            GameDay bench<span className="accent">.</span>
          </h1>
          <p className="muted">
            {saved.aggregates.n} standard incidents.{" "}
            {saved.shifted.aggregates.n} shifted incidents. Six fault families.
          </p>
        </div>
        <button className="button primary" onClick={run} disabled={running}>
          <Icon name={running ? "pulse" : "play"} />
          {running ? `Running ${rows.length} / 36` : "Run GameDay"}
        </button>
      </div>
      <div className="bench-notice">
        <span>
          <i className="dot accent" /> Measured on synthetic seed data
        </span>
        <span>Seeds 1001–1036 · weights frozen on dev seeds 1–12</span>
      </div>
      {error && (
        <div className="alert-banner" role="alert">
          {error}
          <button className="button secondary" onClick={run}>
            Retry
          </button>
        </div>
      )}
      <div className="bench-stats">
        {[
          {
            label: "Engine top-1",
            value: percent(aggregates.engineTop1),
            detail: `${rows.filter((r) => r.top1Hit).length} / ${rows.length} correct`,
            compare: `Best baseline (${aggregates.bestBaseline}) ${percent(aggregates.baselineTop1)}`,
          },
          {
            label: "Engine top-3",
            value: percent(aggregates.engineTop3),
            detail: "Cause in the first three suspects",
            compare: `Same comparator top-3 ${percent(aggregates.baselineTop3)}`,
          },
          {
            label: "Auto-fix gate precision",
            value: percent(aggregates.gate.precision),
            detail: `${aggregates.gate.correct} correct / ${aggregates.gate.allowed} allowed`,
            compare: `Recall ${percent(aggregates.gate.recall)}`,
          },
          {
            label: "Prompt token reduction",
            value: percent(aggregates.tokenReduction),
            detail: `${number(aggregates.tokens.templated.meanTokens)} → ${number(aggregates.meanPackedTokens)} avg.`,
            compare: "vs templated · 1,200-token budget",
          },
        ].map((s, i) => (
          <motion.div
            className="bench-stat"
            key={s.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <span className="eyebrow">{s.label}</span>
            <strong>{rows.length ? s.value : "—"}</strong>
            <p>{s.detail}</p>
            <span className="stat-compare">{s.compare}</span>
          </motion.div>
        ))}
      </div>
      <div className="bench-analysis">
        <CalibrationBars data={aggregates.calibration} />
        <section className="panel bench-integrity">
          <div className="panel-head">
            <h2>The score has boundaries.</h2>
            <Icon name="lock" size={16} />
          </div>
          <div className="panel-pad">
            <div className="mini-row">
              <span>Confidence on hits / misses</span>
              <strong>
                {percent(aggregates.meanConfidenceHits)} /{" "}
                {percent(aggregates.meanConfidenceMisses)}
              </strong>
            </div>
            <div className="mini-row">
              <span>True cause evidence retained</span>
              <strong>{percent(aggregates.rootEvidenceRetained)}</strong>
            </div>
            <p>
              The engine never receives the answer key. Only the scorer compares
              predictions with ground truth. A shuffled-key test guards against
              self-grading.
            </p>
            <p className="microcopy">
              A result on this small synthetic topology does not establish
              production accuracy. Confidence is a heuristic, not a calibrated
              probability. — means no samples.
            </p>
          </div>
        </section>
      </div>
      <section className="panel scoreboard">
        <div className="panel-head">
          <h2>
            Scenario results <span className="count">{rows.length} / 36</span>
          </h2>
          <span className="microcopy" aria-live="polite">
            {running
              ? "Replaying and scoring…"
              : rerun
                ? "Run complete · computed in your browser"
                : "Saved CLI run · reproducible locally"}
          </span>
        </div>
        <div className="run-progress">
          <motion.div animate={{ scaleX: rows.length / 36 }} initial={false} />
        </div>
        <Scoreboard rows={rows} baseline={aggregates.bestBaseline} />
      </section>
      <EvaluationDetails aggregates={aggregates} rows={rows} />
      <section className="panel">
        <div className="panel-head">
          <h2>Shifted suite · generalization check</h2>
        </div>
        <div className="panel-pad">
          <p>
            Seeds 2001–2018 · 5 requests per route/minute · higher noise ·
            intensity 0.25–0.7. Saved frozen evaluation; the run button
            regenerates the standard suite.
          </p>
          <p>
            Engine {percent(saved.shifted.aggregates.engineTop1)} vs best
            baseline {saved.shifted.aggregates.bestBaseline}:{" "}
            {percent(saved.shifted.aggregates.baselineTop1)}.
          </p>
        </div>
      </section>
      <EvaluationDetails
        aggregates={saved.shifted.aggregates}
        rows={saved.shifted.rows}
        title="Shifted suite"
      />
      <CalibrationBars data={saved.shifted.aggregates.calibration} />
      <p className="bench-footnote">
        No external calls. No credentials. Token estimates use ceil(characters /
        4). Every row links back to its replay.
      </p>
    </main>
  );
}
