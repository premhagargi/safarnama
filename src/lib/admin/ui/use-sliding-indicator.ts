"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Moves one indicator element (an underline or a pill) to the selected item,
 * so a selection change glides instead of jumping. The first placement and
 * resizes snap without animation, so nothing slides in on page load.
 *
 * The container must be `position: relative`; the item is found with
 * `selector` inside it. Writes styles directly, so it never re-renders.
 */
export function useSlidingIndicator<C extends HTMLElement>(selector: string, selectedKey: string) {
  const containerRef = useRef<C | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    const place = (animate: boolean) => {
      const target = container.querySelector<HTMLElement>(selector);
      if (!target) {
        indicator.style.opacity = "0";
        return;
      }
      if (!animate) indicator.style.transition = "none";
      indicator.style.opacity = "1";
      indicator.style.width = `${target.offsetWidth}px`;
      indicator.style.transform = `translateX(${target.offsetLeft}px)`;
      if (!animate) {
        void indicator.offsetWidth; // apply the jump before turning transitions back on
        indicator.style.transition = "";
      }
    };

    place(placed.current);
    placed.current = true;

    const observer = new ResizeObserver(() => place(false));
    observer.observe(container);
    return () => observer.disconnect();
  }, [selector, selectedKey]);

  return { containerRef, indicatorRef };
}
