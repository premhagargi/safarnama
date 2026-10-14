"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "@/lib/gsap";

/**
 * Ink Wipe page transition:
 *  1. On route change, an ink panel sweeps upward from the bottom with a champagne hairline.
 *  2. While the screen is covered, the route content updates and snaps to top.
 *  3. The panel exits upward, revealing the newly mounted page smoothly.
 *
 * Skipped on initial page load and for users with prefers-reduced-motion.
 */
export function PageTransition() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    if (!overlayRef.current) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    const el = overlayRef.current;

    // Timeline for Ink Wipe
    const tl = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onStart: () => {
        gsap.set(el, { display: "block", pointerEvents: "auto" });
      },
      onComplete: () => {
        gsap.set(el, { display: "none", pointerEvents: "none" });
      },
    });

    // Animate in from bottom (covering screen)
    tl.fromTo(
      el,
      { clipPath: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)" },
      { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", duration: 0.32 }
    )
      // Brief pause to allow paint & scroll reset
      .to({}, { duration: 0.08 })
      // Animate out toward top (revealing new page)
      .to(el, {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
        duration: 0.36,
      });

    return () => {
      tl.kill();
      gsap.set(el, { display: "none", pointerEvents: "none" });
    };
  }, [pathname]);

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      style={{ display: "none" }}
      className="fixed inset-0 z-[200] pointer-events-none bg-night-900 border-t border-champagne/40"
    />
  );
}
