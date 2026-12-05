"use client";

/**
 * Scroll primitives built on the Lenis engine in SmoothScroll.tsx.
 *
 * Every one of these degrades to a static, fully readable layout when
 * `prefers-reduced-motion` is set — the effects are an enhancement of a
 * page that already works.
 */

import { useEffect, useRef, type ReactNode, type ElementType } from "react";
import { gsap } from "@/lib/gsap";
import { scrollState } from "./SmoothScroll";

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ──────────────────────────────────────────────────────────────
   Reveal — a mask that opens as the element enters.
   Not a fade-up on everything: the image unmasks from the bottom,
   text rises out of an overflow-clip, and children stagger.
   ────────────────────────────────────────────────────────────── */
export function Reveal({
  children,
  as: Tag = "div",
  className = "",
  stagger = 0.08,
  y = 28,
  delay = 0,
  start = "top 82%",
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
    // If reduced motion, just remove the pending guard and show everything
    if (reduced()) {
      el.removeAttribute("data-reveal-pending");
      return;
    }
    const targets = el.querySelectorAll<HTMLElement>("[data-reveal-item]");
    const items = targets.length ? Array.from(targets) : [el];

    const ctx = gsap.context(() => {
      // Remove the pending CSS guard immediately — GSAP now owns opacity/transform
      el.removeAttribute("data-reveal-pending");

      gsap.fromTo(
        items,
        { y, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.1,
          delay,
          stagger,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start, once: true },
        }
      );
    }, el);
    return () => ctx.revert();
  }, [stagger, y, delay, start]);

  return (
    <Tag ref={ref} data-reveal-pending="" className={className}>
      {children}
    </Tag>
  );
}

/* ──────────────────────────────────────────────────────────────
   MaskReveal — a cinematic image/art opening. The cover wipes up
   and the art inside counter-scales, so it feels like a camera
   move rather than a CSS transition.
   ────────────────────────────────────────────────────────────── */
export function MaskReveal({
  children,
  className = "",
  start = "top 85%",
}: {
  children: ReactNode;
  className?: string;
  start?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) {
      el.removeAttribute("data-mask-pending");
      return;
    }
    const inner = el.firstElementChild as HTMLElement | null;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start, once: true } });
      tl.fromTo(
        el,
        { clipPath: "inset(100% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 1.5, ease: "expo.inOut" }
      );
      if (inner) tl.fromTo(inner, { scale: 1.22 }, { scale: 1, duration: 1.7, ease: "expo.out" }, 0);
      // Remove pending mask only after GSAP has applied the initial clipped/scaled state
      el.removeAttribute("data-mask-pending");
    }, el);
    return () => ctx.revert();
  }, [start]);

  return (
    <div ref={ref} data-mask-pending="" className={className}>
      {children}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Parallax — scroll-linked translation. `speed` is the fraction of
   the scrolled distance the layer gives back: 0.2 drifts slowly,
   negative runs against the scroll.
   ────────────────────────────────────────────────────────────── */
export function Parallax({
  children,
  speed = 0.18,
  className = "",
  start,
  end,
}: {
  children: ReactNode;
  speed?: number;
  className?: string;
  start?: string;
  end?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;

    // Detect if inside an above-the-fold hero section
    const isHero = el.closest("[data-hero-bg]") !== null;

    const ctx = gsap.context(() => {
      if (isHero) {
        // Hero background: starts at natural 0 offset at top of page; moves down smoothly on scroll
        gsap.to(el, {
          yPercent: speed * 40,
          ease: "none",
          force3D: true,
          scrollTrigger: {
            trigger: el.parentElement ?? el,
            start: start ?? "top top",
            end: end ?? "bottom top",
            scrub: true,
          },
        });
      } else {
        gsap.fromTo(
          el,
          { yPercent: -speed * 50, force3D: true },
          {
            yPercent: speed * 50,
            ease: "none",
            immediateRender: false,
            force3D: true,
            scrollTrigger: {
              trigger: el.parentElement ?? el,
              start: start ?? "top bottom",
              end: end ?? "bottom top",
              scrub: true,
            },
          }
        );
      }
    }, el);
    return () => ctx.revert();
  }, [speed, start, end]);

  return (
    <div ref={ref} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   VelocityMarquee — a running line of text whose speed and
   direction come from how fast and which way you are scrolling.
   Stop scrolling and it idles; scroll up and it reverses. This is
   the clearest proof on the page that the scroll is a real signal.
   ────────────────────────────────────────────────────────────── */
export function VelocityMarquee({
  text,
  baseSpeed = 0.4,
  className = "",
}: {
  text: string;
  baseSpeed?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const track = el.firstElementChild as HTMLElement | null;
    if (!track) return;

    let x = 0;
    let raf = 0;
    let cachedWidth = track.scrollWidth / 2 || 1;

    let isVisible = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && track) {
          cachedWidth = track.scrollWidth / 2 || 1;
        }
      },
      { threshold: 0.02 }
    );
    io.observe(el);

    const onResize = () => {
      if (track) cachedWidth = track.scrollWidth / 2 || 1;
    };
    window.addEventListener("resize", onResize, { passive: true });

    const loop = () => {
      if (isVisible) {
        x -= baseSpeed + scrollState.velocity * 12;
        if (x <= -cachedWidth) x += cachedWidth;
        if (x > 0) x -= cachedWidth;
        track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      io.disconnect();
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, [baseSpeed]);

  return (
    <div ref={ref} className={`marquee ${className}`} aria-hidden>
      <div className="marquee__track">
        <span>{text}</span>
        <span>{text}</span>
      </div>
    </div>
  );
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

    const ctx = gsap.context(() => {
      gsap.fromTo(
        lines,
        { yPercent: 115 },
        {
          yPercent: 0,
          duration: 1.3,
          delay,
          stagger: 0.09,
          ease: "expo.out",
          ...(trigger ? { scrollTrigger: { trigger: el, start: "top 88%", once: true } } : {}),
        }
      );
    }, el);
    return () => ctx.revert();
  }, [delay, trigger]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
