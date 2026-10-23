import { useMemo } from "react";
import { generateScenario } from "../../../gameday/generator";
import { motion, useReducedMotion } from "motion/react";
import saved from "../../../../bench-results.json";
import { Scene } from "./Scene";
import { Counter } from "./Counter";
import { entrance } from "./motion";
const sample = saved.rows.find((r) => r.seed === 1002)!;
export function Pain() {
  const reduced = useReducedMotion();
  const webErrors = useMemo(() => {
    const t = generateScenario(1002).telemetry;
    return t.logs.filter(
      (l) =>
        l.service === "web" &&
        l.severity === "ERROR" &&
        l.ts >= t.window.incidentStart,
    ).length;
  }, []);
  return (
    <Scene id="pain" index="02" title="The symptom trap">
      <motion.h2 variants={entrance}>
        The loudest service
        <br />
        can be <span className="danger">the victim.</span>
      </motion.h2>
      <div className="pain-panels">
        <motion.div variants={entrance} className="propagation-panel">
          <span className="eyebrow">THE FAILURE MOVES UPSTREAM</span>
          <div className="propagation-flow">
            {["postgres", "inventory", "checkout", "gateway", "web"].map(
              (s, i) => (
                <motion.div
                  key={s}
                  className={
                    i === 0 ? "origin-node" : i === 4 ? "victim-node" : ""
                  }
                  initial={reduced ? false : { opacity: 0.2, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.35 }}
                >
                  <code>{s}</code>
                  <span>
                    {i === 0
                      ? "query slows"
                      : i === 4
                        ? "reports failures"
                        : "waits → times out"}
                  </span>
                </motion.div>
              ),
            )}
          </div>
          <div className="pain-metric danger">
            <Counter value={webErrors} />{" "}
            <small>
              ERROR records
              <br />
              on web · incident #1002
            </small>
          </div>
          <p className="muted">
            The caller reports the pain. The bottleneck lives deeper in the
            trace.
          </p>
        </motion.div>
        <motion.div variants={entrance} className="log-panel">
          <span className="eyebrow">THE PROMPT KEEPS GROWING</span>
          <div className="log-stream">
            {Array.from({ length: 7 }, (_, i) => (
              <motion.div
                key={i}
                initial={reduced ? false : { opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.16 }}
              >
                <span>10:3{i}:04</span>
                <b>ERROR</b>
                <code>{i % 2 ? "gateway" : "web"} request timed out</code>
              </motion.div>
            ))}
          </div>
          <div className="pain-metric">
            <Counter value={sample.tokens.rawDump.tokens} />
            <small>
              tokens · dump everything
              <br />
              incident #1002
            </small>
          </div>
          <p className="muted">Repeated symptoms become expensive context.</p>
        </motion.div>
      </div>
    </Scene>
  );
}
