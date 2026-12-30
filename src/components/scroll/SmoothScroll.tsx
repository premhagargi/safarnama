"use client";

/**
 * Lightweight native anchor-scroll coordinator.
 * Keeps root scrolling 100% on the browser/OS compositor with zero scroll listeners.
 */

import { useEffect } from "react";
import { withGsap } from "@/lib/gsap-later";

/** Smoothly scroll to a target (element, selector, or vertical offset). */
export function scrollTo(
  target: string | number | HTMLElement,
  options: { offset?: number; duration?: number; immediate?: boolean } = {}
) {
  if (typeof window === "undefined") return;
  const behavior: ScrollBehavior = options.immediate ? "auto" : "smooth";
  const offset = options.offset ?? 0;

  if (typeof target === "number") {
    window.scrollTo({ top: target + offset, behavior });
    return;
  }

  const el =
    typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top, behavior });
}

export function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) document.documentElement.classList.add("no-smooth");
    const stop = withGsap(({ gsap, ScrollTrigger }) => {
      // Keep GSAP synced to native high-refresh display timing without 33ms step clamping.
      if (!reduced) gsap.ticker.lagSmoothing(0);
      const raf = requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        // It puts the browser's own scroll memory back on; PageMoves looks after that here.
        ScrollTrigger.clearScrollMemory("manual");
      });
      return () => cancelAnimationFrame(raf);
    });

    // Handled here with motion off too: a plain jump leaves a history entry the router
    // doesn't know, and coming back to it later would keep showing the page left behind.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href*="#"]');
      if (!a) return;
      const href = a.getAttribute("href") || "";
      const hash = href.slice(href.indexOf("#"));
      if (hash.length < 2) return;
      const samePage = href.startsWith("#") || href.startsWith(window.location.pathname);
      if (!samePage) return;
      const el = document.querySelector<HTMLElement>(hash);
      if (!el) return;
      e.preventDefault();
      // Pages with bars of their own say how much room they need with scroll-margin-top.
      const room = Number.parseFloat(getComputedStyle(el).scrollMarginTop) || 80;
      scrollTo(el, { offset: -room, immediate: reduced });
      // The next Tab starts from where they landed.
      if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true });
      history.pushState(null, "", hash);
    };
    document.addEventListener("click", onClick);

    return () => {
      stop();
      document.removeEventListener("click", onClick);
    };
  }, []);

  return null;
}
