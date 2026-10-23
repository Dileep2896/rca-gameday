import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { stagger } from "./motion";
export function Scene({
  id,
  index,
  title,
  children,
}: {
  id: string;
  index: string;
  title: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <section id={id} className="story-scene" aria-label={title}>
      <motion.div
        className="scene-content"
        initial={reduced ? false : "hidden"}
        whileInView="visible"
        viewport={{ amount: 0.25, once: true }}
        variants={stagger}
      >
        <div className="scene-kicker">
          <span>THE CASE FOR GAMEDAY</span>
          <code>{index} / 05</code>
        </div>
        {children}
      </motion.div>
    </section>
  );
}
