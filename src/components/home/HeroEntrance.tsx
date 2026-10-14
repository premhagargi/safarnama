"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";

/**
 * Coordinated entrance timeline for the home hero text column.
 * Animates meridian -> H1 line 1 -> H1 line 2 -> body copy -> action buttons -> next departure line.
 */
export function HeroEntrance({ children }: { children: React.ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.from(".hero-meridian", { y: 12, opacity: 0, duration: 0.6, delay: 0.1 })
        .from(".hero-line-1 > span", { y: "105%", duration: 0.85 }, "-=0.3")
        .from(".hero-line-2 > span", { y: "105%", duration: 0.85 }, "-=0.65")
        .from(".hero-body", { y: 12, opacity: 0, duration: 0.7 }, "-=0.5")
        .from(".hero-ctas", { y: 10, opacity: 0, duration: 0.6 }, "-=0.45")
        .from(".hero-next", { y: 8, opacity: 0, duration: 0.5 }, "-=0.4");
    },
    { scope: containerRef }
  );

  return <div ref={containerRef}>{children}</div>;
}
