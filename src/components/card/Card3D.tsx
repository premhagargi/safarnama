"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * The hero object: the Destination Card in CSS 3D. Idles gently, tilts toward
 * the pointer on desktop, flips on tap. Faces are server-rendered and passed
 * in, so this component only owns transforms. Reduced motion: static tilt.
 */
export function Card3D({ front, back, label }: { front: ReactNode; back: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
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

  const idle = !reduced && !interacting && !flipped;

  return (
    <div className="grid justify-items-center gap-5">
      <div className="card3d-stage relative w-full" onPointerMove={onMove} onPointerLeave={onLeave}>
        <div ref={ref} className={`card3d ${idle ? "is-idle" : ""} ${interacting ? "is-active" : ""} ${flipped ? "is-flipped" : ""}`}>
          <div className="card3d__edge" />
          <div className="card3d__face shadow-[0_40px_80px_rgb(0_0_0/0.55)]">
            {front}
            <div className="card3d__sheen" />
          </div>
          <div className="card3d__face card3d__face--back shadow-[0_40px_80px_rgb(0_0_0/0.55)]">{back}</div>
        </div>
        <div className="card-shadow" aria-hidden />
      </div>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        className="inline-flex min-h-11 items-center gap-2 px-3 text-ivory-muted transition-colors hover:text-ivory"
      >
        <Icon name="flip" size={16} />
        <span className="t-meta">{flipped ? "Show the front" : `Turn over ${label}`}</span>
      </button>
    </div>
  );
}
