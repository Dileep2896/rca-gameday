import { motion, useReducedMotion } from "motion/react";
import { Scene } from "./Scene";
import { entrance } from "./motion";
import { Icon } from "../Icon";
export function Hook() {
  const reduced = useReducedMotion();
  return (
    <Scene id="hook" index="01" title="The wrong suspect">
      <div className="story-split">
        <div>
          <motion.h1 variants={entrance}>
            Your AI SRE
            <br />
            just blamed
            <br />
            <span className="danger">the frontend.</span>
          </motion.h1>
          <motion.p variants={entrance} className="story-lede">
            The errors are real.
            <br />
            The conclusion needs evidence.
          </motion.p>
          <motion.a variants={entrance} href="#pain" className="story-scroll">
            Follow the failure <span>↓</span>
          </motion.a>
        </div>
        <motion.div variants={entrance} className="hook-visual">
          <motion.div
            className="story-alert"
            animate={reduced ? {} : { opacity: [1, 0.6, 1] }}
            transition={{ duration: 1.6, repeat: 2 }}
          >
            <Icon name="alert" />
            <div>
              <span>INCIDENT DETECTED</span>
              <strong>High 5xx on /checkout</strong>
              <small>web · HTTP 504 · elevated latency</small>
            </div>
            <span className="tag red">FIRING</span>
          </motion.div>
          <div className="hook-chain">
            {["web", "gateway", "checkout", "inventory", "postgres"].map(
              (s, i) => (
                <motion.div
                  key={s}
                  className={`hook-node ${i === 0 ? "blamed" : ""}`}
                  initial={reduced ? false : { opacity: 0.3 }}
                  whileInView={{ opacity: 1 }}
                  transition={{ delay: i * 0.22 + 0.2 }}
                >
                  <code>{s}</code>
                  {i === 0 ? (
                    <span className="tag red">blamed</span>
                  ) : (
                    <span className="muted">{i === 4 ? "?" : "↓"}</span>
                  )}
                </motion.div>
              ),
            )}
          </div>
          <div className="story-caption">
            <span className="danger">✕</span> Error volume alone cannot locate
            the cause.
          </div>
        </motion.div>
      </div>
    </Scene>
  );
}
