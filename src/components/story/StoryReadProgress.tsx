"use client";

import { useEffect, useRef } from "react";

/**
 * Passive GPU-composited reading progress bar for story articles.
 * Uses direct DOM transform: scaleX(...) with zero React re-renders during scroll.
 */
export function StoryReadProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ticking = false;
    const update = () => {
      const el = barRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      const progress = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0;
      el.style.transform = `scaleX(${progress})`;
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        update();
        ticking = false;
      });
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] bg-transparent">
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-crimson"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
