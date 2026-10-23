import { useState } from "react";
import type { EvidenceBundle } from "../../engine/pack";
import type { Narration } from "../../engine/narrator";
import { Icon } from "./Icon";
export function EvidencePack({
  bundle,
  narration,
}: {
  bundle: EvidenceBundle;
  narration: Narration;
}) {
  const [status, setStatus] = useState("Copy bundle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(bundle.text);
      setStatus("Copied");
    } catch {
      setStatus("Copy unavailable");
    }
  }
  return (
    <section className="panel evidence-pack">
      <div className="panel-head">
        <h2>
          Evidence pack <span className="count">{bundle.items.length}</span>
        </h2>
        <button className="text-button" onClick={copy}>
          <Icon name="copy" size={14} />
          {status}
        </button>
      </div>
      <div className="pack-summary">
        <span>
          <i className="dot accent" /> Budget respected
        </span>
        <code>
          {bundle.tokens} / {bundle.budgetTokens} tokens
        </code>
      </div>
      <div className="packed-items">
        {bundle.items.map((item) => (
          <details key={item.id} id={item.id}>
            <summary>
              <span className="pack-type">{item.type}</span>
              <span className="pack-component">{item.component}</span>
              <code>{item.tokens} t</code>
            </summary>
            <pre>{item.text}</pre>
          </details>
        ))}
      </div>
      <div className="narration">
        <span className="eyebrow">
          <Icon name="pulse" size={14} /> MOCK NARRATOR{" "}
          <span className="tag">deterministic</span>
        </span>
        <p>{narration.text}</p>
        <div className="citation-links">
          {narration.citations.map((id) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={() => {
                const element = document.getElementById(id);
                if (element instanceof HTMLDetailsElement) element.open = true;
              }}
            >
              [{id}]
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
