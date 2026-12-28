"use client";
/** Four corners that show where to hold the page, and sit on the page itself once it's found. Moved directly, not through React, to stay smooth. */
import { useImperativeHandle, useRef, type Ref } from "react";
import type { Quad } from "@passport/core";

export type CornersHandle = { follow(q: Quad | null): void };
/** How the picture sits in the window, in pixels: the window's size, and the whole picture's height at full width. */
export type Window = { w: number; h: number; whole: number };

export const PAGE = { fill: 0.88, ratio: 88 / 125 };
const ARMS = ["M2 34V14A12 12 0 0 1 14 2H34", "M-34 2H-14A12 12 0 0 1 -2 14V34", "M-2 -34V-14A12 12 0 0 1 -14 -2H-34", "M34 -2H14A12 12 0 0 1 2 -14V-34"];

export const restingQuad = ({ w, h }: Window): Quad => {
  const pw = w * PAGE.fill, ph = pw * PAGE.ratio, x = (w - pw) / 2, y = (h - ph) / 2;
  return [{ x, y }, { x: x + pw, y }, { x: x + pw, y: y + ph }, { x, y: y + ph }];
};

export function Corners({ ref, window: win, help }: { ref: Ref<CornersHandle>; window: Window; help: boolean }) {
  const arms = useRef<(SVGPathElement | null)[]>([]);
  const rest = restingQuad(win);
  useImperativeHandle(ref, () => ({
    follow(q) {
      const top = (win.whole - win.h) / 2;
      const to = q ? upright(q.map((p) => ({ x: p.x * win.w, y: p.y * win.whole - top })) as Quad) : rest;
      arms.current.forEach((a, i) => a?.style.setProperty("transform", `translate(${to[i].x}px, ${to[i].y}px)`));
    },
  }));
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {ARMS.map((d, i) => (
        <path
          key={i}
          ref={(el) => {
            arms.current[i] = el;
          }}
          d={d}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          className={`transition-[transform,stroke] duration-150 ease-out motion-reduce:transition-none ${help ? "stroke-honey-soft" : "stroke-paper-0"}`}
          style={{ transform: `translate(${rest[i].x}px, ${rest[i].y}px)` }}
        />
      ))}
    </svg>
  );
}

/** The page's corners in screen order, however the passport is turned. */
function upright(q: Quad): Quad {
  const byY = [...q].sort((a, b) => a.y - b.y);
  const [tl, tr] = byY.slice(0, 2).sort((a, b) => a.x - b.x), [bl, br] = byY.slice(2).sort((a, b) => a.x - b.x);
  return [tl, tr, br, bl];
}
