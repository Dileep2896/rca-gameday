import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";
export function Counter({
  value,
  suffix = "",
  digits = 0,
}: {
  value: number;
  suffix?: string;
  digits?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null),
    inView = useInView(ref, { once: true }),
    reduced = useReducedMotion();
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (!inView || reduced) return;
    const controls = animate(0, value, {
      duration: 1.8,
      ease: "easeOut",
      onUpdate: setCurrent,
    });
    return () => controls.stop();
  }, [inView, value, reduced]);
  return (
    <span ref={ref}>
      {(reduced ? value : current).toLocaleString("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })}
      {suffix}
    </span>
  );
}
