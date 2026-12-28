"use client";

import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Photos that behave like a stack of cards.
 *
 * Swipe towards the next photo and it slides in from the edge and settles on top,
 * while the one underneath sinks back and dims. Swipe back and the top photo lifts
 * off the stack to reveal the one beneath. Everything follows the finger
 * continuously; letting go finishes or undoes the move depending on how far and how
 * fast it went.
 *
 * Only the photo before, the current one and the next are mounted.
 */

export type PhotoStackHandle = { go: (direction: 1 | -1) => void };

type Props = {
  count: number;
  index: number;
  onIndexChange: (index: number) => void;
  /** Draws one photo. `active` is true for the photo on top. */
  renderSlide: (index: number, active: boolean) => ReactNode;
  /** A tap (not a swipe) on the top photo. */
  onTap?: (index: number) => void;
  /** Turn swiping off, e.g. while a photo is zoomed. */
  disabled?: boolean;
  /** Tailwind classes for each card (background, corner radius). */
  slideClassName?: string;
  className?: string;
  label: string;
};

const SINK = 0.06; // how much the photo underneath shrinks
const DIM = 0.38; // how dark the photo underneath gets
/** How far past the edge the next card waits, so its shadow stays hidden. */
const PARK = 48;
const DURATION = 340;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const LOCK_PX = 8;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const PhotoStack = forwardRef<PhotoStackHandle, Props>(function PhotoStack(
  { count, index, onIndexChange, renderSlide, onTap, disabled = false, slideClassName = "", className = "", label },
  ref
) {
  const frameRef = useRef<HTMLDivElement>(null);
  const layers = useRef(new Map<number, HTMLDivElement>());
  const dims = useRef(new Map<number, HTMLDivElement>());
  const busy = useRef(false);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    axis: "x" | "y" | null;
    dx: number;
    samples: { t: number; x: number }[];
  } | null>(null);
  const swallowClick = useRef(false);

  const width = () => frameRef.current?.clientWidth || 1;

  /** Draws every mounted card for a drag offset `dx` (negative = towards the next photo). */
  const paint = useCallback(
    (dx: number, animate: boolean) => {
      const w = width();
      const p = Math.max(-1, Math.min(1, dx / w));
      const ms = animate && !reducedMotion() ? DURATION : 0;
      layers.current.forEach((el, i) => {
        const k = i - index;
        // Positions are a share of the card's own width (plus a fixed px park), so they stay right
        // even when the frame is measured before it has a size, e.g. inside a dialog that is opening.
        let f = 0;
        let px = 0;
        let s = 1;
        let d = 0;
        if (k === 0) {
          f = p > 0 ? p : 0;
          s = p < 0 ? 1 + SINK * p : 1;
          d = p < 0 ? -p * DIM : 0;
        } else if (k === 1) {
          // Parked past the edge by its shadow's width, so no shadow shows at rest.
          f = p < 0 ? 1 + p : 1;
          px = p < 0 ? (1 + p) * PARK : PARK;
        } else if (k === -1) {
          s = 1 - SINK + (p > 0 ? SINK * p : 0);
          d = p > 0 ? (1 - p) * DIM : DIM;
        }
        el.style.transition = ms ? `transform ${ms}ms ${EASE}` : "none";
        el.style.transform = `translate3d(calc(${f * 100}% + ${px}px),0,0) scale(${s})`;
        const dim = dims.current.get(i);
        if (dim) {
          dim.style.transition = ms ? `opacity ${ms}ms ${EASE}` : "none";
          dim.style.opacity = String(d);
        }
      });
    },
    [index]
  );

  // A new top photo starts at rest, with no animation, so nothing jumps.
  useLayoutEffect(() => {
    paint(0, false);
  }, [paint, count]);

  /** Finishes a move to the next (-1 offset) or previous (+1) photo, or springs back. */
  const settle = useCallback(
    (toward: -1 | 0 | 1) => {
      const target = toward === 0 ? index : index - toward;
      if (target < 0 || target >= count || toward === 0) {
        paint(0, true);
        return;
      }
      busy.current = true;
      paint(toward * width(), true);
      window.setTimeout(() => {
        busy.current = false;
        onIndexChange(target);
      }, reducedMotion() ? 0 : DURATION);
    },
    [count, index, onIndexChange, paint]
  );

  useImperativeHandle(ref, () => ({ go: (direction) => !busy.current && settle(direction === 1 ? -1 : 1) }), [settle]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // A drag that ended with no click left behind must not eat the next real tap.
    swallowClick.current = false;
    if (disabled || busy.current || count < 2) return;
    if (drag.current) {
      // A second finger: this is a pinch, not a swipe.
      drag.current = null;
      paint(0, true);
      return;
    }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, dx: 0, samples: [{ t: e.timeStamp, x: e.clientX }] };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.axis) {
      if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
      g.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (g.axis === "y") {
        drag.current = null; // let the page scroll
        return;
      }
      frameRef.current?.setPointerCapture(e.pointerId);
    }
    // Past the first or last photo the stack resists instead of moving freely.
    const atEdge = (dx > 0 && index === 0) || (dx < 0 && index === count - 1);
    g.dx = atEdge ? dx * 0.22 : dx;
    g.samples.push({ t: e.timeStamp, x: e.clientX });
    if (g.samples.length > 5) g.samples.shift();
    paint(g.dx, false);
  };

  const end = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    drag.current = null;
    if (g.axis !== "x") {
      // A touch tap opens on lift: Android can drop the click that follows it, which left the
      // first tap on a photo doing nothing. The click, if it still comes, is swallowed.
      if (!cancelled && g.axis === null && e.pointerType !== "mouse" && onTap) {
        swallowClick.current = true;
        onTap(index);
      }
      return;
    }
    swallowClick.current = true;
    if (cancelled) return settle(0);
    const first = g.samples[0];
    const lastS = g.samples[g.samples.length - 1];
    const v = (lastS.x - first.x) / Math.max(1, lastS.t - first.t); // px per ms
    const progress = g.dx / width();
    const flick = Math.abs(v) > 0.45 && Math.sign(v) === Math.sign(g.dx);
    if (Math.abs(progress) > 0.33 || (flick && Math.abs(progress) > 0.04)) settle(g.dx < 0 ? -1 : 1);
    else settle(0);
  };

  return (
    <div
      ref={frameRef}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={-1}
      className={`relative isolate touch-pan-y select-none overflow-hidden ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => end(e, false)}
      onPointerCancel={(e) => end(e, true)}
      onClickCapture={(e) => {
        if (swallowClick.current) {
          swallowClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          if (!busy.current) settle(-1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (!busy.current) settle(1);
        }
      }}
    >
      {[index - 1, index, index + 1]
        .filter((i) => i >= 0 && i < count)
        .map((i) => (
          <div
            key={i}
            ref={(el) => {
              if (el) layers.current.set(i, el);
              else layers.current.delete(i);
            }}
            aria-hidden={i !== index}
            inert={i !== index}
            className={`absolute inset-0 overflow-hidden shadow-[-14px_0_34px_-10px_rgb(20_16_12/0.38)] will-change-transform ${slideClassName}`}
            style={{ zIndex: 10 + i, transform: i > index ? `translate3d(calc(100% + ${PARK}px),0,0)` : i < index ? `scale(${1 - SINK})` : undefined }}
            onClick={i === index && onTap ? () => onTap(i) : undefined}
          >
            {renderSlide(i, i === index)}
            <div
              ref={(el) => {
                if (el) dims.current.set(i, el);
                else dims.current.delete(i);
              }}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-night-900"
              style={{ opacity: i < index ? DIM : 0 }}
            />
          </div>
        ))}
    </div>
  );
});
