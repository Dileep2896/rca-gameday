import { useMemo, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { generateScenario } from "../../gameday/generator";
import saved from "../../../bench-results.json";
import { alertHeadline } from "../../engine/windows";
import { GAMEDAY_SEEDS, SHIFT_SEEDS } from "../../gameday/suites";
import { revealScenario, developmentPrior } from "../../gameday/score";
import { rankSuspects } from "../../engine/rank";
import { baselineRankings, type BaselineName } from "../../engine/baseline";
import { comparisonBundles, packEvidence } from "../../engine/pack";
import { MockNarrator } from "../../engine/narrator";
import { TopologyMap } from "../components/TopologyMap";
import { Timeline } from "../components/Timeline";
import { SuspectList } from "../components/SuspectList";
import { ConfidenceGate } from "../components/ConfidenceGate";
import { EvidencePack } from "../components/EvidencePack";
import { TokenMeter } from "../components/TokenMeter";
import { Icon } from "../components/Icon";
import { clockTime, kindName, number } from "../format";
export default function Console() {
  const [params, setParams] = useSearchParams();
  const candidate = Number(params.get("seed") ?? 1002);
  const seed = [...GAMEDAY_SEEDS, ...SHIFT_SEEDS].includes(candidate)
    ? candidate
    : 1002;
  return (
    <ConsoleIncident
      key={seed}
      seed={seed}
      selectSeed={(s) => setParams({ seed: String(s) })}
    />
  );
}
function ConsoleIncident({
  seed,
  selectSeed,
}: {
  seed: number;
  selectSeed: (s: number) => void;
}) {
  const [budget, setBudget] = useState(1200),
    [revealed, setRevealed] = useState(false),
    [selection, setSelection] = useState<string | null>(null);
  const telemetry = useMemo(() => generateScenario(seed).telemetry, [seed]);
  const ranking = useMemo(() => rankSuspects(telemetry), [telemetry]);
  const templated = useMemo(
    () => comparisonBundles(telemetry).templated,
    [telemetry],
  );
  const headline = useMemo(() => alertHeadline(telemetry), [telemetry]);
  const packed = useMemo(
    () => packEvidence(telemetry, ranking, { budgetTokens: budget }),
    [telemetry, ranking, budget],
  );
  const narration = useMemo(
    () => new MockNarrator().narrate(packed, ranking),
    [packed, ranking],
  );
  const truth = useMemo(
    () => (revealed ? revealScenario(seed) : null),
    [revealed, seed],
  );
  const bestBaseline = (
    SHIFT_SEEDS.includes(seed)
      ? saved.shifted.aggregates.bestBaseline
      : saved.aggregates.bestBaseline
  ) as BaselineName;
  const baseline = useMemo(
    () => baselineRankings(telemetry, developmentPrior())[bestBaseline],
    [telemetry, bestBaseline],
  );
  const selected = selection ?? ranking.suspects[0]?.component ?? "";
  return (
    <div className="console-shell">
      <aside className="incident-sidebar">
        <div className="sidebar-title">
          <span className="eyebrow">REPLAY LIBRARY</span>
          <span className="count">
            {saved.rows.length + saved.shifted.rows.length}
          </span>
        </div>
        <h2>
          One incident.
          <br />A known answer.
        </h2>
        <p className="muted">Investigate first. Reveal when ready.</p>
        <label className="mobile-picker">
          Incident
          <select
            aria-label="Select incident"
            value={seed}
            onChange={(e) => selectSeed(Number(e.target.value))}
          >
            {[...saved.rows, ...saved.shifted.rows].map((row) => (
              <option key={row.seed} value={row.seed}>
                Incident #{row.seed}
              </option>
            ))}
          </select>
        </label>
        <div className="incident-list">
          {[...saved.rows, ...saved.shifted.rows].map((row) => (
            <button
              key={row.seed}
              className={row.seed === seed ? "active" : ""}
              onClick={() => selectSeed(row.seed)}
              aria-current={row.seed === seed ? "true" : undefined}
            >
              <span>
                <i className="incident-dot" />
                Incident #{row.seed}
              </span>
              <small>{row.alertHeadline}</small>
              {row.seed === seed && <Icon name="chevron" size={14} />}
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <Icon name="lock" size={15} />
          <span>
            Answer keys stay outside
            <br />
            the ranking engine.
          </span>
        </div>
      </aside>
      <main className="console-main">
        <div className="breadcrumb">
          Synthetic shop <span>/</span> Incident replay <span>/</span>
          <code>#{seed}</code>
        </div>
        <div className="page-heading">
          <div>
            <div className="eyebrow">INVESTIGATE / REPLAY / VERIFY</div>
            <h1>Incident #{seed}</h1>
            <p className="muted">Follow the evidence. Find the cause.</p>
          </div>
          <div className="heading-actions">
            <Link className="button secondary" to="/story">
              <Icon name="play" size={14} />
              Watch the story
            </Link>
            <button
              className="button primary"
              onClick={() => setRevealed((v) => !v)}
            >
              <Icon name="eye" size={16} />
              {revealed ? "Hide answer" : "Reveal answer"}
            </button>
          </div>
        </div>
        <div className="alert-banner">
          <span className="alert-icon">
            <Icon name="alert" size={18} />
          </span>
          <div>
            <strong>{headline}</strong>
            <span>
              Alert onset {clockTime(ranking.onset)} UTC · edge telemetry
            </span>
          </div>
          <span className="tag amber">SYNTHETIC REPLAY</span>
        </div>
        {truth && (
          <section className="answer-reveal" aria-live="polite">
            <span className="eyebrow">Ground truth</span>
            <h2>
              {truth.component}{" "}
              <span className="muted">/ {kindName(truth.kind)}</span>
            </h2>
            <p>{truth.note}</p>
            <div className="inline-gap">
              <span
                className={`tag ${ranking.suspects[0]?.component === truth.component ? "teal" : "red"}`}
              >
                Engine:{" "}
                {ranking.suspects[0]?.component === truth.component
                  ? "HIT"
                  : "MISS"}
              </span>
              <span
                className={`tag ${baseline[0] === truth.component ? "teal" : "red"}`}
              >
                Best baseline ({bestBaseline}):{" "}
                {baseline[0] === truth.component ? "HIT" : "MISS"} (
                {baseline[0]})
              </span>
              <span className="microcopy">
                Actual onset {clockTime(truth.onset)} UTC
              </span>
            </div>
          </section>
        )}
        <Timeline telemetry={telemetry} onset={ranking.onset} />
        <div className="console-grid">
          <div className="main-column">
            <section className="panel">
              <div className="panel-head">
                <h2>Trace the failure</h2>
                <span className="microcopy">
                  {number(telemetry.spans.length)} spans · click a component
                </span>
              </div>
              <TopologyMap
                telemetry={telemetry}
                ranking={ranking}
                selected={selected}
                onSelect={setSelection}
              />
            </section>
            <SuspectList
              ranking={ranking}
              selected={selected}
              onSelect={setSelection}
            />
            <EvidencePack bundle={packed} narration={narration} />
          </div>
          <aside className="inspector">
            <ConfidenceGate ranking={ranking} />
            <section className="panel">
              <div className="panel-head">
                <h2>Less noise. More signal.</h2>
              </div>
              <div className="panel-pad">
                <TokenMeter naive={templated.tokens} packed={packed.tokens} />
                <label className="budget-label" htmlFor="budget">
                  Evidence budget <code>{budget} tokens</code>
                </label>
                <input
                  id="budget"
                  type="range"
                  min="200"
                  max="2000"
                  step="100"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                />
                <div className="gate-labels">
                  <span>200</span>
                  <span>2,000</span>
                </div>
              </div>
            </section>
            <div className="investigation-note">
              <Icon name="code" size={18} />
              <h3>Evidence before action.</h3>
              <p>
                Rankings use traces, log templates, metric shifts, and recent
                changes. No LLM decides the score.
              </p>
              <Link to="/bench">
                Measure it across 36 incidents <Icon name="arrow" size={14} />
              </Link>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
