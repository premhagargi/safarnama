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
 * HeroEntrance wraps hero sections to provide smooth, quick, cinematic entrance animations
 * (background image smooth fade & subtle push, typography line-rise, metadata fade-in).
 */
export function HeroEntrance({ pageKey, children, className = "" }: HeroEntranceProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Reduced motion -> skip animation entirely
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      root.removeAttribute("data-hero-entrance");
      return;
    }

    const bg = root.querySelector<HTMLElement>("[data-hero-bg]");
    const lines = root.querySelectorAll<HTMLElement>("[data-hero-line], .hero-line > span");
    const fades = root.querySelectorAll<HTMLElement>("[data-hero-fade]");

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onStart: () => {
          // GSAP has taken over, remove the CSS guard
          root.removeAttribute("data-hero-entrance");
        },
      });

      if (bg) {
        // Smooth, quick fade-in with subtle push-in settle
        gsap.set(bg, { opacity: 0, scale: 1.025, force3D: true });
        tl.to(
          bg,
          { opacity: 1, scale: 1, duration: 0.7, ease: "power2.out", force3D: true },
          0
        );
      }

      if (lines.length) {
        // Smooth rise & opacity fade
        gsap.set(lines, { opacity: 0, y: 24 });
        tl.to(
          lines,
          { opacity: 1, y: 0, duration: 0.65, stagger: 0.05, ease: "power3.out" },
          0.06
        );
      }

      if (fades.length) {
        // Quick, silky metadata fade-in
        gsap.set(fades, { opacity: 0, y: 16 });
        tl.to(
          fades,
          { opacity: 1, y: 0, duration: 0.6, stagger: 0.04, ease: "power2.out" },
          0.12
        );
      }
    }, root);

    return () => ctx.revert();
  }, [pageKey]);

  return (
    <div ref={rootRef} data-hero-entrance="pending" className={`contents ${className}`}>
      {children}
    </div>
  );
}
