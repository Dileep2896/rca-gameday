import { motion } from "motion/react";
import { Scene } from "./Scene";
import { entrance } from "./motion";
import { Icon } from "../Icon";
export function Decision() {
  return (
    <Scene id="decision" index="03" title="The decision">
      <motion.h2 variants={entrance}>
        Don’t just budget the answer.
        <br />
        <span className="accent">Put it to the test.</span>
      </motion.h2>
      <div className="decision-grid">
        <motion.div variants={entrance} className="decision-card rejected">
          <span className="eyebrow">THE NARROWER OPTION</span>
          <Icon name="chart" size={36} />
          <h3>Token budget guard</h3>
          <p>
            Predicts spend,
            <br />
            doesn’t make answers right.
          </p>
          <span className="decision-verdict">Cost visibility alone</span>
        </motion.div>
        <motion.div variants={entrance} className="decision-card chosen">
          <span className="eyebrow accent">THE CHOSEN APPROACH</span>
          <Icon name="pulse" size={36} />
          <h3>
            GameDay bench +<br />
            evidence-ranked RCA
          </h3>
          <ul>
            {[
              "Replay faults with a known answer",
              "Cause vs symptom on the trace graph",
              "Confidence that gates auto-fix",
            ].map((s) => (
              <li key={s}>
                <Icon name="check" size={17} />
                {s}
              </li>
            ))}
          </ul>
          <span className="decision-verdict accent">
            Accuracy and cost, measured together
          </span>
        </motion.div>
      </div>
    </Scene>
  );
}
