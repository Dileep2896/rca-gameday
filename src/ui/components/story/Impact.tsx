import { motion } from "motion/react";
import { Link } from "react-router-dom";
import saved from "../../../../bench-results.json";
import { Scene } from "./Scene";
import { entrance } from "./motion";
import { Counter } from "./Counter";
import { Icon } from "../Icon";
export function Impact() {
  const a = saved.aggregates;
  return (
    <Scene id="impact" index="05" title="Measured impact">
      <motion.div variants={entrance} className="eyebrow accent">
        {a.n} STANDARD SYNTHETIC INCIDENTS
      </motion.div>
      <motion.h2 variants={entrance}>
        Trust starts
        <br />
        with <span className="accent">a scorecard.</span>
      </motion.h2>
      <div className="impact-metrics">
        <motion.div variants={entrance}>
          <strong>
            <Counter value={a.engineTop1 * 100} suffix="%" digits={1} />
          </strong>
          <span>Engine top-1 accuracy</span>
          <small>
            vs <Counter value={a.baselineTop1 * 100} suffix="%" /> best baseline
            ({a.bestBaseline})
          </small>
        </motion.div>
        <motion.div variants={entrance}>
          <strong>
            <Counter value={a.tokenReduction * 100} suffix="%" digits={1} />
          </strong>
          <span>Fewer prompt tokens</span>
          <small>vs templated · character-based estimate</small>
        </motion.div>
        <motion.div variants={entrance}>
          <strong>
            <Counter
              value={(a.gate.precision ?? 0) * 100}
              suffix="%"
              digits={1}
            />
          </strong>
          <span>Auto-fix gate precision</span>
          <small>
            {a.gate.correct} correct / {a.gate.allowed} allowed ·{" "}
            {a.gate.wrongAutoFix} wrong
          </small>
        </motion.div>
      </div>
      <motion.p variants={entrance} className="impact-caveat">
        Measured on synthetic seed data. Shifted suite top-1:{" "}
        {(saved.shifted.aggregates.engineTop1 * 100).toFixed(1)}%.
        <br />
        Inspect every prediction. Challenge the confidence. Replay it yourself.
      </motion.p>
      <motion.div variants={entrance} className="story-ctas">
        <Link className="button primary" to="/">
          Open the console <Icon name="arrow" />
        </Link>
        <Link className="button secondary" to="/bench">
          Run GameDay <Icon name="play" size={15} />
        </Link>
      </motion.div>
    </Scene>
  );
}
