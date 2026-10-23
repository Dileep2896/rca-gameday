import { motion, useReducedMotion } from "motion/react";
import saved from "../../../../bench-results.json";
import { generateScenario } from "../../../gameday/generator";
import { rankSuspects } from "../../../engine/rank";
import { packEvidence } from "../../../engine/pack";
import { useMemo } from "react";
import { Scene } from "./Scene";
import { entrance } from "./motion";
import { Counter } from "./Counter";
import { Icon } from "../Icon";
const sample = saved.rows.find((r) => r.seed === 1002)!;
const baseline =
  sample.baselines[
    saved.aggregates.bestBaseline as keyof typeof sample.baselines
  ];
export function BeforeAfter() {
  const reduced = useReducedMotion();
  const citation = useMemo(() => {
    const t = generateScenario(sample.seed).telemetry;
    return (
      packEvidence(t, rankSuspects(t), { budgetTokens: 1200 }).items.find(
        (i) => i.component === sample.engineTop1 && i.type === "span",
      )?.id ?? "no span citation retained"
    );
  }, []);
  return (
    <Scene id="before-after" index="04" title="Before and after">
      <motion.h2 variants={entrance}>
        Same incident.
        <br />
        <span className="accent">Compare the evidence.</span>
      </motion.h2>
      <div className="before-after">
        <motion.div variants={entrance} className="comparison-card before">
          <span className="eyebrow">
            BASELINE / {saved.aggregates.bestBaseline}
          </span>
          <div className="blame-card">
            <Icon name="alert" />
            <strong>{baseline.top1}</strong>
            <span className={`tag ${baseline.top1Hit ? "teal" : "red"}`}>
              {baseline.top1Hit ? "hit" : "miss"}
            </span>
          </div>
          <div className="raw-stack">
            {Array.from({ length: 9 }, (_, i) => (
              <motion.div
                key={i}
                initial={reduced ? false : { scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                style={{ width: `${95 - (i % 3) * 13}%` }}
              />
            ))}
          </div>
          <div className="comparison-tokens">
            <Counter value={sample.tokens.templated.tokens} />
            <small>tokens · templated context</small>
          </div>
        </motion.div>
        <div className="comparison-arrow">
          <Icon name="arrow" size={30} />
        </div>
        <motion.div variants={entrance} className="comparison-card after">
          <span className="eyebrow accent">AFTER / RANKED EVIDENCE</span>
          <div className="ranked-diagram">
            {sample.engineTop3.map((s, i) => (
              <motion.div
                key={s}
                initial={reduced ? false : { opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{
                  delay: 0.4 + i * 0.18,
                  type: "spring",
                  damping: 22,
                }}
              >
                <code>0{i + 1}</code>
                <strong>{s}</strong>
                <span>{i === 0 ? "self time ↑" : "candidate"}</span>
              </motion.div>
            ))}
          </div>
          <div className="diagram-citation">
            [{citation}]<br />
            Engine {sample.top1Hit ? "hit" : "miss"} · truth:{" "}
            {sample.trueComponent}.
          </div>
          <div className="diagram-gate">
            <Icon name="branch" size={16} />
            {Math.round(sample.confidence * 100)}% confidence →{" "}
            {sample.gateAllowed ? "PR allowed" : "human review"}
          </div>
          <div className="comparison-tokens accent">
            <Counter value={sample.packedTokens} />
            <small>tokens · cited evidence</small>
          </div>
        </motion.div>
      </div>
      <motion.p variants={entrance} className="story-caption">
        Actual replay: incident #{sample.seed}. Engine{" "}
        {sample.top1Hit ? "hit" : "miss"}; baseline{" "}
        {baseline.top1Hit ? "hit" : "miss"}. Confidence is a heuristic.
      </motion.p>
    </Scene>
  );
}
