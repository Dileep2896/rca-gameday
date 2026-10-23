import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useReducedMotion } from "motion/react";
import { Hook } from "../components/story/Hook";
import { Pain } from "../components/story/Pain";
import { Decision } from "../components/story/Decision";
import { BeforeAfter } from "../components/story/BeforeAfter";
import { Impact } from "../components/story/Impact";
const scenes = ["hook", "pain", "decision", "before-after", "impact"];
export default function Story() {
  const [params] = useSearchParams(),
    reduced = useReducedMotion(),
    container = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0),
    [playing, setPlaying] = useState(params.get("autoplay") === "1");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) setActive(scenes.indexOf(e.target.id));
      },
      { root: container.current, threshold: 0.5 },
    );
    container.current
      ?.querySelectorAll("section")
      .forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || reduced) return;
    const timer = setTimeout(() => {
      const next = active + 1;
      if (next >= scenes.length) {
        setPlaying(false);
        return;
      }
      document
        .getElementById(scenes[next])
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      setActive(next);
    }, 4500);
    return () => clearTimeout(timer);
  }, [playing, reduced, active]);
  function go(index: number) {
    setPlaying(false);
    document
      .getElementById(scenes[index])
      ?.scrollIntoView({
        behavior: reduced ? "instant" : "smooth",
        block: "start",
      });
  }
  return (
    <div className="story-shell">
      <main className="story-main" ref={container}>
        <Hook />
        <Pain />
        <Decision />
        <BeforeAfter />
        <Impact />
      </main>
      <div className="story-controls">
        <span>
          RCA GAMEDAY <span className="muted">/ THE STORY</span>
        </span>
        <div className="scene-dots">
          {scenes.map((s, i) => (
            <button
              key={s}
              aria-label={`Go to scene ${i + 1}`}
              aria-current={active === i ? "step" : undefined}
              className={active === i ? "active" : ""}
              onClick={() => go(i)}
            >
              <span />
            </button>
          ))}
        </div>
        <button
          className="text-button"
          disabled={!!reduced}
          onClick={() => {
            if (active === 4) {
              document
                .getElementById("hook")
                ?.scrollIntoView({ behavior: "instant" });
              setActive(0);
            }
            setPlaying((v) => !v);
          }}
        >
          {reduced
            ? "Reduced motion"
            : playing
              ? "Pause autoplay"
              : "Play story"}{" "}
          {playing ? "Ⅱ" : "▷"}
        </button>
      </div>
    </div>
  );
}
