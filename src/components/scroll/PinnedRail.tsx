"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";

/**
 * Vertical scroll becomes horizontal travel.
 *
 * On desktop the section pins to the viewport and its track slides sideways
 * for exactly as long as the track is wider than the screen — the page's own
 * scroll distance is spent moving *along* the collection. Lenis smooths the
 * input, so the track glides rather than stepping with the wheel.
 *
 * Depth: every `[data-rail-parallax]` inside a panel travels against the
 * track at a different rate (`data-speed`, default 0.12 of its width), so
 * the photographs slide behind their frames.
 *
 * A progress bar and a counter follow the track. Below 1024px, or with
 * reduced motion, none of this runs: the track is a native swipe rail.
 */
export function PinnedRail({
  children,
  className = "",
  total,
}: {
  children: ReactNode;
  className?: string;
  /** Panel count, for the "02 / 06" counter. */
  total: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const track = section.querySelector<HTMLElement>("[data-rail-track]");
      const bar = section.querySelector<HTMLElement>("[data-rail-bar]");
      const count = section.querySelector<HTMLElement>("[data-rail-count]");
      if (!track) return;

      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + 96);

      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.9,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (bar) bar.style.transform = `scaleX(${self.progress})`;
            if (count) count.textContent = String(Math.min(total, Math.floor(self.progress * total) + 1)).padStart(2, "0");
          },
        },
      });

      // Photographs travel against the track, behind their frames.
      section.querySelectorAll<HTMLElement>("[data-rail-parallax]").forEach((el) => {
        const panel = el.closest<HTMLElement>("[data-rail-panel]") ?? el;
        const speed = Number(el.dataset.speed || 0.12);
        gsap.fromTo(
          el,
          { xPercent: -speed * 100 },
          {
            xPercent: speed * 100,
            ease: "none",
            scrollTrigger: {
              trigger: panel,
              containerAnimation: tween,
              start: "left right",
              end: "right left",
              scrub: true,
            },
          }
        );
      });
    });

    return () => mm.revert();
  }, [total]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
