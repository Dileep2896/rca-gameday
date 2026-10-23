import { useState } from "react";
import type { Ranking } from "../../engine/types";
import { kindName } from "../format";
import { Icon } from "./Icon";
export function SuspectList({
  ranking,
  selected,
  onSelect,
}: {
  ranking: Ranking;
  selected: string;
  onSelect: (s: string) => void;
}) {
  const [all, setAll] = useState(false);
  const rows = all ? ranking.suspects : ranking.suspects.slice(0, 3);
  return (
    <section className="panel suspects">
      <div className="panel-head">
        <h2>
          Ranked suspects{" "}
          <span className="count">{ranking.suspects.length}</span>
        </h2>
        <button className="text-button" onClick={() => setAll(!all)}>
          {all ? "Show top 3" : "Show all"} <Icon name="chevron" size={13} />
        </button>
      </div>
      <div className="suspect-columns">
        <span>COMPONENT / HYPOTHESIS</span>
        <span>SCORE</span>
      </div>
      {rows.map((s, i) => (
        <div
          className={`suspect ${selected === s.component ? "is-selected" : ""}`}
          key={s.component}
        >
          <button
            className="suspect-trigger"
            aria-expanded={selected === s.component}
            onClick={() =>
              onSelect(selected === s.component ? "" : s.component)
            }
          >
            <span className="rank-index">{String(i + 1).padStart(2, "0")}</span>
            <span className="suspect-name">
              <strong>{s.component}</strong>
              <small>{kindName(s.kind)}</small>
            </span>
            <span
              className={`tag ${s.role === "cause" ? "teal" : s.role === "symptom" ? "red" : ""}`}
            >
              {s.role === "cause" ? "cause?" : s.role}
            </span>
            <span className="score-value">
              {s.score.toFixed(3)}
              <span className="score-track">
                <i style={{ width: `${s.score * 100}%` }} />
              </span>
            </span>
            <Icon name="chevron" size={13} />
          </button>
          {selected === s.component && (
            <div className="suspect-details">
              <div className="signal-chips">
                {Object.entries(s.signals)
                  .filter(([, v]) => v >= 0.15)
                  .map(([k, v]) => (
                    <span key={k}>
                      {k} <b>{v.toFixed(2)}</b>
                    </span>
                  ))}
              </div>
              <p className="muted">
                Observed evidence · component rank is a hypothesis
              </p>
              {s.evidence.map((e) => (
                <div className="evidence-ref" key={e.id}>
                  <code>[{e.id}]</code>
                  <span>{e.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {!all && selected && !rows.some((s) => s.component === selected) && (
        <button className="text-button panel-pad" onClick={() => setAll(true)}>
          Show evidence for {selected} →
        </button>
      )}
    </section>
  );
}
