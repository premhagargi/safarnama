"use client";

import { useEffect, useRef, type ReactNode } from "react";
import s from "./sign-in.module.css";

/** Takes the height of what's in it, and moves there instead of jumping when that changes. */
export function SmoothHeight({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content) return;
    let first = true;
    const watch = new ResizeObserver(() => {
      box.style.height = `${content.offsetHeight}px`;
      if (!first) return;
      first = false;
      // The first size is simply there; only later changes move.
      requestAnimationFrame(() => box.setAttribute("data-live", ""));
    });
    watch.observe(content);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={outer} className={s.grow}>
      <div ref={inner}>{children}</div>
    </div>
  );
}
