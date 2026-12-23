"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";
import { Icon } from "@/components/ui/Icon";

/**
 * The hero object: the Destination Card in CSS 3D. Idles gently, tilts toward
 * the pointer on desktop, flips on tap. Faces are server-rendered and passed
 * in, so this component only owns transforms. Reduced motion: static tilt.
 *
 * `scrollTurn`: the card starts showing its back and turns to face you as it
 * scrolls up the screen. `tone` sets the flip button for a dark or light page.
 */
export function Card3D({
  front,
  back,
  label,
  scrollTurn = false,
  tone = "night",
}: {
  front: ReactNode;
  back: ReactNode;
  label: string;
  scrollTurn?: boolean;
  tone?: "night" | "paper";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const turnRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    try {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReduced(mq.matches);
      const on = () => setReduced(mq.matches);
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    } catch {
      /* older browsers: keep motion defaults */
    }
  }, []);

  useEffect(() => {
    const el = turnRef.current;
    if (!scrollTurn || !el || reduced) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { rotateY: -165, rotateX: 8, y: 40 },
        {
          rotateY: 0,
          rotateX: 0,
          y: 0,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top 95%", end: "center 55%", scrub: 0.7 },
        }
      );
    }, el);
    return () => ctx.revert();
  }, [scrollTurn, reduced]);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduced || flipped || e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--ry", `${(px - 0.5) * 26 - 8}deg`);
    el.style.setProperty("--rx", `${(0.5 - py) * 18 + 2}deg`);
    el.style.setProperty("--sx", `${Math.round(px * 100)}%`);
    el.style.setProperty("--sy", `${Math.round(py * 100)}%`);
    setInteracting(true);
  }

  function onLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.removeProperty("--ry");
    el.style.removeProperty("--rx");
    el.style.removeProperty("--sx");
    el.style.removeProperty("--sy");
    setInteracting(false);
  }

  const shade = tone === "paper" ? "shadow-[0_24px_48px_-12px_rgb(39_38_45/0.35)]" : "shadow-[0_40px_80px_rgb(0_0_0/0.55)]";
  const idle = !reduced && !interacting && !flipped;

  return (
    <div className="grid justify-items-center gap-5">
      <div className="card3d-stage relative w-full" onPointerMove={onMove} onPointerLeave={onLeave}>
        <div ref={turnRef} className="card3d-turn">
          <div ref={ref} className={`card3d ${idle ? "is-idle" : ""} ${interacting ? "is-active" : ""} ${flipped ? "is-flipped" : ""}`}>
            <div className="card3d__edge" />
            <div className={`card3d__face ${shade}`}>
              {front}
              <div className="card3d__sheen" />
            </div>
            <div className={`card3d__face card3d__face--back ${shade}`}>{back}</div>
          </div>
        </div>
        <div className="card-shadow" aria-hidden />
      </div>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        aria-label={flipped ? "Show the front" : `Turn over ${label}`}
        className={`inline-flex min-h-11 items-center gap-2 px-3 transition-colors ${
          tone === "paper" ? "text-ink-muted hover:text-ink" : "text-ivory-muted hover:text-ivory"
        }`}
      >
        <Icon name="flip" size={16} />
        <span className="text-[0.9375rem] font-medium">{flipped ? "Show the front" : "Turn it over"}</span>
      </button>
    </div>
  );
}
