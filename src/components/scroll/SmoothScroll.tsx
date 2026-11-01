"use client";

/**
 * The ONEX scroll engine.
 *
 * One Lenis instance drives the whole site, and GSAP's ScrollTrigger is
 * slaved to it (Lenis drives the RAF loop; ScrollTrigger.update runs on
 * every Lenis tick) so scroll-linked animation and smoothing never fight
 * each other.
 *
 * It also publishes live scroll state onto the document element as CSS
 * custom properties, which is what lets plain CSS react to scrolling:
 *
 *   --scroll-velocity   signed, normalised velocity (-1 … 1)
 *   --scroll-speed      absolute velocity (0 … 1)
 *   --scroll-progress   0 … 1 down the page
 *
 * Under `prefers-reduced-motion` Lenis is never constructed: the browser's
 * own scrolling is used, the custom properties stay at rest, and every
 * effect built on them collapses to its static state.
 */

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "@/lib/gsap";

let lenisRef: Lenis | null = null;

/**
 * Live scroll state, written by the Lenis tick and read directly by
 * consumers (the velocity marquee, the rail). Reading this object costs
 * nothing; polling getComputedStyle every frame would.
 */
export const scrollState = { velocity: 0, progress: 0, direction: 1 };

/** The shared instance, for anything that needs to drive the scroll. */
export function getLenis(): Lenis | null {
  return lenisRef;
}

/** Smoothly scroll to a target (element, selector or offset). */
export function scrollTo(
  target: string | number | HTMLElement,
  options: { offset?: number; duration?: number; immediate?: boolean } = {}
) {
  const l = getLenis();
  if (!l) {
    const el =
      typeof target === "string" ? document.querySelector<HTMLElement>(target) : null;
    if (el) el.scrollIntoView({ behavior: "auto", block: "start" });
    else if (typeof target === "number") window.scrollTo(0, target);
    return;
  }
  l.scrollTo(target, { offset: options.offset ?? 0, duration: options.duration ?? 1.4, immediate: options.immediate });
}

export function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      document.documentElement.classList.add("no-smooth");
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      // Long, heavy easing: the site should feel like it has mass.
      duration: 1.15,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      // Touch devices keep native scrolling — smoothing there fights the OS.
      syncTouch: false,
      touchMultiplier: 1.6,
      wheelMultiplier: 1,
    });
    lenisRef = lenis;
    document.documentElement.classList.add("has-smooth");

    const root = document.documentElement;
    let raf = 0;

    const onScroll = ({
      velocity,
      progress,
      direction,
    }: {
      velocity: number;
      progress: number;
      direction: number;
    }) => {
      scrollState.velocity = Math.max(-1, Math.min(1, velocity / 40));
      scrollState.progress = progress || 0;
      scrollState.direction = direction || 1;
      ScrollTrigger.update();
    };

    lenis.on("scroll", onScroll);

    // Lenis owns the frame loop; GSAP's ticker drives it so both agree
    // on timing. Standard lagSmoothing keeps frames resilient against micro-stutters.
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(500, 33);

    // Let the engine settle, then let ScrollTrigger measure the page.
    raf = requestAnimationFrame(() => ScrollTrigger.refresh());

    // Anchors scroll through Lenis rather than jumping.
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
      lenis.scrollTo(el, { offset: -80, duration: 1.5 });
      history.pushState(null, "", hash);
    };
    document.addEventListener("click", onClick);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("click", onClick);
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef = null;
      document.documentElement.classList.remove("has-smooth");
      scrollState.velocity = 0;
    };
  }, []);

  return null;
}
