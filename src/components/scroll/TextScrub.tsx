"use client";

import { useEffect, useRef } from "react";
import { withGsap } from "@/lib/gsap-later";

/**
 * A statement that is read by scrolling. Every word starts dim and lights up
 * in turn as the paragraph travels up the screen — the scroll position *is*
 * the reading position. Scrubbed against Lenis, so it tracks the eased scroll
 * rather than the raw wheel.
 *
 * `emphasis` words (matched case-insensitively, punctuation ignored) are set
 * in italic champagne once lit.
 *
 * Reduced motion: all words are simply fully lit.
 */
export function TextScrub({
  text,
  emphasis = [],
  emphasisClass = "italic text-crimson",
  className = "",
}: {
  text: string;
  emphasis?: string[];
  emphasisClass?: string;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(/\s+/);
  const em = new Set(emphasis.map((w) => w.toLowerCase()));

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const spans = el.querySelectorAll<HTMLElement>("[data-w]");
    return withGsap(({ gsap }) => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          spans,
          { opacity: 0.22 },
          {
            opacity: 1,
            ease: "none",
            stagger: 0.12,
            scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 42%", scrub: true },
          }
        );
      }, el);
      return () => ctx.revert();
    });
  }, [text]);

  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => {
        const clean = w.replace(/[.,;:!?"'—–-]/g, "").toLowerCase();
        return (
          <span key={i} data-w className={`opacity-[0.22] ${em.has(clean) ? emphasisClass : ""}`}>
            {w}
            {i < words.length - 1 ? " " : ""}
          </span>
        );
      })}
    </p>
  );
}
