"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { withGsap } from "@/lib/gsap-later";
import { DURATION, EASE, STAGGER } from "@/lib/motion";

/**
 * Global viewport reveal orchestrator using native IntersectionObserver so
 * animations never leave elements invisible or clipped on client navigation or
 * fast mobile scroll.
 */
export function GsapObserver() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

    return withGsap(({ gsap }) => {
      const done = new WeakSet<Element>();
      const ctx = gsap.context(() => {});

      const animateElement = (el: HTMLElement) => {
        if (done.has(el)) return;
        done.add(el);

        ctx.add(() => {
          if (el.classList.contains("gsap-rise")) {
            gsap.fromTo(
              el,
              { y: 18, opacity: 0.01 },
              { y: 0, opacity: 1, duration: DURATION.slow, ease: EASE.standard, clearProps: "transform,opacity" }
            );
          } else if (el.classList.contains("gsap-reveal")) {
            gsap.fromTo(
              el,
              { scale: 1.03, opacity: 0.85 },
              { scale: 1, opacity: 1, duration: DURATION.slow, ease: EASE.standard, clearProps: "transform,opacity,clipPath" }
            );
          } else if (el.classList.contains("gsap-draw")) {
            const shapes = el.querySelectorAll<SVGGeometryElement>("path, polyline, line");
            shapes.forEach((shape) => {
              const len = shape.getTotalLength ? shape.getTotalLength() : 640;
              gsap.set(shape, { strokeDasharray: len, strokeDashoffset: len });
              gsap.to(shape, { strokeDashoffset: 0, duration: DURATION.scene, ease: EASE.inOut });
            });
          } else if (el.classList.contains("gsap-stagger")) {
            const children = Array.from(el.children) as HTMLElement[];
            if (children.length > 0) {
              gsap.fromTo(
                children,
                { y: 18, opacity: 0.01 },
                {
                  y: 0,
                  opacity: 1,
                  duration: DURATION.slow,
                  stagger: STAGGER.items,
                  ease: "power3.out",
                  clearProps: "transform,opacity",
                }
              );
            }
          }
        });
      };

      const targets = Array.from(
        document.querySelectorAll<HTMLElement>(".gsap-rise, .gsap-reveal, .gsap-draw, .gsap-stagger")
      );

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 120) {
              observer.unobserve(entry.target);
              animateElement(entry.target as HTMLElement);
            }
          });
        },
        { rootMargin: "120px 0px", threshold: 0.01 }
      );

      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        // Above-the-fold SSR content is already visible — only animate elements scrolled into view below the fold.
        if (rect.top >= window.innerHeight * 0.94) {
          observer.observe(el);
        }
      });

      return () => {
        observer.disconnect();
        ctx.revert();
      };
    });
  }, [pathname]);

  return null;
}
