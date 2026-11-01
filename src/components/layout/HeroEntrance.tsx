"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// In-memory set for instantaneous checks during client-side navigation in current tab
const visitedSet = new Set<string>();
const STORAGE_KEY = "onex_visited_hero";

export function hasVisitedPage(pageKey: string): boolean {
  if (typeof window === "undefined") return false;
  if (visitedSet.has(pageKey)) return true;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const list: string[] = JSON.parse(raw);
    if (Array.isArray(list) && list.includes(pageKey)) {
      visitedSet.add(pageKey);
      return true;
    }
  } catch {
    // sessionStorage unavailable
  }
  return false;
}

export function recordVisitedPage(pageKey: string): void {
  visitedSet.add(pageKey);
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(pageKey)) {
      list.push(pageKey);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore quota errors
  }
}

interface HeroEntranceProps {
  pageKey: string;
  children: ReactNode;
  className?: string;
}

/**
 * HeroEntrance wraps hero sections to provide smooth, cinematic entrance animations
 * (background image smooth fade & subtle push, typography line-rise, metadata fade-in).
 *
 * Runs ONCE per page per session. If the user navigates back to this page,
 * the animation is skipped so the view renders immediately and stably.
 */
export function HeroEntrance({ pageKey, children, className = "" }: HeroEntranceProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Reduced motion or already visited in this session -> skip animation entirely!
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || hasVisitedPage(pageKey)) {
      return;
    }

    // Mark as visited so going back or revisiting does not re-trigger
    recordVisitedPage(pageKey);

    const bg = root.querySelector<HTMLElement>("[data-hero-bg]");
    const lines = root.querySelectorAll<HTMLElement>("[data-hero-line], .hero-line > span");
    const fades = root.querySelectorAll<HTMLElement>("[data-hero-fade]");

    const ctx = gsap.context(() => {
      const tl = gsap.timeline();

      if (bg) {
        tl.fromTo(
          bg,
          { opacity: 0, scale: 1.07 },
          { opacity: 1, scale: 1, duration: 1.5, ease: "power2.out" },
          0
        );
      }

      if (lines.length) {
        tl.fromTo(
          lines,
          { yPercent: 118 },
          { yPercent: 0, duration: 1.35, stagger: 0.09, ease: "expo.out" },
          0.15
        );
      }

      if (fades.length) {
        tl.fromTo(
          fades,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 1.15, stagger: 0.08, ease: "expo.out" },
          0.35
        );
      }
    }, root);

    return () => ctx.revert();
  }, [pageKey]);

  return (
    <div ref={rootRef} className={`contents ${className}`}>
      {children}
    </div>
  );
}
