"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { gsap, ScrollTrigger } from "@/lib/gsap";

/**
 * Global ScrollTrigger orchestrator for the site.
 * Handles:
 *  - .gsap-rise: subtle upward fade-in
 *  - .gsap-reveal: upward clip-path reveal (for artwork / frames)
 *  - .gsap-draw: SVG stroke self-drawing
 *  - .gsap-stagger: container whose direct children stagger into view
 */
export function GsapObserver() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // In reduced motion mode, show everything immediately
    if (reducedMotion) {
      document
        .querySelectorAll<HTMLElement>(".gsap-rise, .gsap-reveal, .gsap-draw, .gsap-stagger > *")
        .forEach((el) => {
          el.style.opacity = "1";
          el.style.transform = "none";
          el.style.clipPath = "none";
        });
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Rise elements (fade up)
      gsap.utils.toArray<HTMLElement>(".gsap-rise").forEach((el) => {
        gsap.from(el, {
          y: 22,
          opacity: 0,
          duration: 0.85,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            start: "top 90%",
            once: true,
          },
        });
      });

      // 2. Reveal elements (clip-path open from bottom)
      gsap.utils.toArray<HTMLElement>(".gsap-reveal").forEach((el) => {
        gsap.from(el, {
          clipPath: "inset(100% 0 0 0)",
          duration: 0.95,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            start: "top 90%",
            once: true,
          },
        });
      });

      // 3. Draw elements (SVG stroke animation)
      gsap.utils.toArray<SVGGeometryElement>(".gsap-draw path, .gsap-draw polyline, .gsap-draw line").forEach((shape) => {
        const len = shape.getTotalLength ? shape.getTotalLength() : 640;
        gsap.set(shape, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(shape, {
          strokeDashoffset: 0,
          duration: 1.6,
          ease: "power2.inOut",
          scrollTrigger: {
            trigger: shape,
            start: "top 88%",
            once: true,
          },
        });
      });

      // 4. Staggered card grids
      document.querySelectorAll<HTMLElement>(".gsap-stagger").forEach((container) => {
        const children = gsap.utils.toArray<HTMLElement>(container.children as unknown as HTMLElement[]);
        if (children.length > 0) {
          gsap.from(children, {
            y: 24,
            opacity: 0,
            duration: 0.7,
            stagger: 0.08,
            ease: "power3.out",
            scrollTrigger: {
              trigger: container,
              start: "top 90%",
              once: true,
            },
          });
        }
      });
    });

    // Refresh triggers to ensure accurate positions after render
    const raf = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      cancelAnimationFrame(raf);
      ctx.revert();
    };
  }, [pathname]);

  return null;
}
