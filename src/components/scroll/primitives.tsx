"use client";

/**
 * Scroll primitives built on the Lenis engine in SmoothScroll.tsx.
 *
 * Every one of these degrades to a static, fully readable layout when
 * `prefers-reduced-motion` is set — the effects are an enhancement of a
 * page that already works.
 */

import { useEffect, useRef, type ReactNode, type ElementType } from "react";
import { withGsap } from "@/lib/gsap-later";
import { DURATION, EASE, STAGGER } from "@/lib/motion";

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function observeOnce(el: HTMLElement, onEnter: () => void, rootMargin = "120px 0px") {
  if (typeof window === "undefined") return () => {};
  // Already visible in initial viewport at mount: do NOT hide and re-animate SSR content.
  const rect = el.getBoundingClientRect();
  if (rect.top < window.innerHeight * 0.94) {
    return () => {};
  }
  let fired = false;
  const trigger = () => {
    if (fired) return;
    fired = true;
    observer.disconnect();
    onEnter();
  };
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting || e.boundingClientRect.top <= window.innerHeight + 120)) {
        trigger();
      }
    },
    { rootMargin, threshold: 0.01 }
  );
  observer.observe(el);
  return () => observer.disconnect();
}

/* ──────────────────────────────────────────────────────────────
   Reveal — subtle compositor rise as the element enters view.
   Never locks children behind clip-path or stuck opacity:0.
   ────────────────────────────────────────────────────────────── */
export function Reveal({
  children,
  as: Tag = "div",
  className = "",
  stagger = 0.08,
  y = 20,
  delay = 0,
  start: _start = "top 82%",
}: {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  stagger?: number;
  y?: number;
  delay?: number;
  start?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.removeAttribute("data-reveal-pending");
    if (reduced()) return;

    const targets = el.querySelectorAll<HTMLElement>("[data-reveal-item]");
    const items = targets.length ? Array.from(targets) : [el];

    return withGsap(({ gsap, SplitText }) => {
      const ctx = gsap.context(() => {}, el);
      const disconnect = observeOnce(el, () => {
        ctx.add(() => {
          // Headlines marked data-split rise word by word out of a mask;
          // everything else gets the plain rise.
          const headlines = items.filter((i) => i.hasAttribute("data-split"));
          const rest = items.filter((i) => !i.hasAttribute("data-split"));
          headlines.forEach((h, n) => {
            const split = SplitText.create(h, { type: "words", mask: "words", aria: "auto" });
            gsap.fromTo(
              split.words,
              { yPercent: 110 },
              {
                yPercent: 0,
                duration: DURATION.scene,
                delay: delay + n * 0.1,
                stagger: STAGGER.words,
                ease: EASE.emphasis,
                onComplete: () => split.revert(),
              }
            );
          });
          if (rest.length) {
            gsap.fromTo(
              rest,
              { y, opacity: 0.01 },
              {
                y: 0,
                opacity: 1,
                duration: DURATION.slow,
                delay: delay + (headlines.length ? 0.18 : 0),
                stagger,
                ease: EASE.emphasis,
                clearProps: "transform,opacity",
              }
            );
          }
        });
      });

      return () => {
        disconnect();
        ctx.revert();
      };
    });
  }, [stagger, y, delay]);

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}

/* ──────────────────────────────────────────────────────────────
   MaskReveal — cinematic camera settle without clipping hit targets.
   Always keeps the outer container 100% hittable and visible.
   ────────────────────────────────────────────────────────────── */
export function MaskReveal({
  children,
  className = "",
  start: _start = "top 85%",
}: {
  children: ReactNode;
  className?: string;
  start?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.removeAttribute("data-mask-pending");
    if (reduced()) return;
    const inner = el.firstElementChild as HTMLElement | null;

    return withGsap(({ gsap }) => {
      const ctx = gsap.context(() => {}, el);
      const disconnect = observeOnce(el, () => {
        ctx.add(() => {
          if (inner) {
            gsap.fromTo(
              inner,
              { scale: 1.08 },
              { scale: 1, duration: DURATION.scene, ease: EASE.emphasis, clearProps: "transform" }
            );
          }
        });
      });

      return () => {
        disconnect();
        ctx.revert();
      };
    });
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Parallax — keeps hero frame positioning without main-thread scroll scrub jitter.
   ────────────────────────────────────────────────────────────── */
export function Parallax({
  children,
  className = "",
}: {
  children: ReactNode;
  speed?: number;
  className?: string;
  start?: string;
  end?: string;
}) {
  return <div className={className}>{children}</div>;
}

/* ──────────────────────────────────────────────────────────────
   CounterScale — pairs with a pinned/parallax parent: the art
   inside scales down slightly as the section passes, so a still
   image reads as a slow push-in.
   ────────────────────────────────────────────────────────────── */
export function KenBurns({
  children,
  className = "",
  from = 1.16,
  to = 1,
}: {
  children: ReactNode;
  className?: string;
  from?: number;
  to?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    return withGsap(({ gsap }) => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          el,
          { scale: from },
          {
            scale: to,
            ease: "none",
            scrollTrigger: { trigger: el.parentElement ?? el, start: "top bottom", end: "bottom top", scrub: true },
          }
        );
      }, el);
      return () => ctx.revert();
    });
  }, [from, to]);

  return (
    <div ref={ref} className={className} style={{ willChange: "transform" }}>
      {children}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   LineRise — display type that rises line by line out of a clip.
   Each child of the container must be a .hero-line wrapper.
   ────────────────────────────────────────────────────────────── */
export function LineRise({
  children,
  className = "",
  delay = 0,
  trigger = true,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  trigger?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const lines = el.querySelectorAll<HTMLElement>(".hero-line > span");
    if (!lines.length) return;

    return withGsap(({ gsap }) => {
      const ctx = gsap.context(() => {}, el);
      const run = () => {
        ctx.add(() => {
          gsap.fromTo(
            lines,
            { yPercent: 100 },
            {
              yPercent: 0,
              duration: DURATION.slow,
              delay,
              stagger: STAGGER.items,
              ease: EASE.emphasis,
              clearProps: "transform",
            }
          );
        });
      };
      const disconnect = trigger ? observeOnce(el, run) : (() => { run(); return () => {}; })();
      return () => {
        disconnect();
        ctx.revert();
      };
    });
  }, [delay, trigger]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   ScrubOpen — a photo that opens from a thin strip to its full
   frame as it scrolls into view, tied to the scroll position.
   The first child is the image layer; it settles from a slight
   zoom at the same time. Reduced motion: shown open.
   ────────────────────────────────────────────────────────────── */
export function ScrubOpen({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const inner = el.firstElementChild as HTMLElement | null;
    return withGsap(({ gsap }) => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: el, start: "top 95%", end: "center 55%", scrub: 0.6 },
        });
        tl.fromTo(el, { clipPath: "inset(40% 6% 40% 6% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)" }, 0);
        if (inner) tl.fromTo(inner, { scale: 1.3 }, { scale: 1 }, 0);
      }, el);
      return () => ctx.revert();
    });
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
