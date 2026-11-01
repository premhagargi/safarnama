"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { gsap } from "@/lib/gsap";
import { Icon } from "@/components/ui/Icon";
import { usePlanner } from "@/components/planner/PlannerContext";
import { hasVisitedPage, recordVisitedPage } from "@/components/layout/HeroEntrance";

export interface HeroCaption {
  slug: string;
  city: string;
  region: string;
  number: string;
  coordinates: string;
  headline: string;
}

const HOLD = 7000; // ms each destination stays up

/**
 * The cinematic opener: real photography of all six destinations, cut
 * together as a slideshow. Each cut is a mask wipe with the incoming
 * photograph settling out of a slow push-in while the outgoing one slides
 * away — a camera move, not a cross-fade.
 *
 * Scrolling away is part of the shot: the whole stack drifts and scales
 * down against the page, scrubbed by the Lenis scroll, while the type lifts
 * off and fades.
 *
 * The slides arrive as server-rendered children (<Scene>), so images are
 * static <picture> elements and this component only owns motion.
 * Reduced motion: no autoplay, no wipes — manual selection swaps instantly.
 */
export function HeroSlides({ captions, children }: { captions: HeroCaption[]; children: ReactNode }) {
  const slides = Children.toArray(children);
  const [index, setIndex] = useState(0);
  const root = useRef<HTMLElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const capRef = useRef<HTMLDivElement>(null);
  const current = useRef(0);
  const busy = useRef(false);
  const reduced = useRef(false);

  const go = useCallback(
    (next: number) => {
      if (next === current.current || busy.current) return;
      const from = layers.current[current.current];
      const to = layers.current[next];
      if (!from || !to) return;

      if (reduced.current) {
        gsap.set(from, { autoAlpha: 0 });
        gsap.set(to, { autoAlpha: 1, clipPath: "none", zIndex: 1 });
        current.current = next;
        setIndex(next);
        return;
      }

      busy.current = true;
      const toInner = to.firstElementChild as HTMLElement;
      const fromInner = from.firstElementChild as HTMLElement;
      gsap.set(to, { autoAlpha: 1, zIndex: 2 });
      gsap.set(from, { zIndex: 1 });

      gsap
        .timeline({
          onComplete: () => {
            gsap.set(from, { autoAlpha: 0 });
            gsap.set(to, { zIndex: 1 });
            gsap.set(fromInner, { xPercent: 0, scale: 1 });
            current.current = next;
            busy.current = false;
          },
        })
        .fromTo(to, { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.5, ease: "expo.inOut" }, 0)
        .fromTo(toInner, { scale: 1.28, xPercent: 9 }, { scale: 1, xPercent: 0, duration: 2.4, ease: "expo.out" }, 0)
        .to(fromInner, { xPercent: -12, duration: 1.5, ease: "expo.inOut" }, 0);
      setIndex(next);
    },
    []
  );

  // Autoplay, paused when the tab is hidden or the hero is off-screen.
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced.current) return;
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.2 });
    if (root.current) io.observe(root.current);
    let cancelled = false;
    let timer = 0;
    const tick = () => {
      if (cancelled) return;
      if (visible && !document.hidden) go((current.current + 1) % slides.length);
      timer = window.setTimeout(tick, HOLD);
    };
    timer = window.setTimeout(tick, HOLD);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, slides.length]);

  // First-time smooth fade-in for the initial background photograph
  useEffect(() => {
    if (reduced.current || hasVisitedPage("home-hero")) {
      // Already visited or reduced-motion: ensure first layer is fully visible
      const firstLayer = layers.current[0];
      if (firstLayer) gsap.set(firstLayer, { opacity: 1, scale: 1, visibility: "visible" });
      return;
    }
    const firstLayer = layers.current[0];
    if (firstLayer) {
      // The first layer starts at opacity:0 via the data-hero-first-layer CSS rule
      // so there's no flash before GSAP runs.
      gsap.fromTo(firstLayer, { opacity: 0, scale: 1.07 }, { opacity: 1, scale: 1, duration: 1.5, ease: "power2.out" });
    }
  }, []);

  // Caption rises in on each cut.
  useEffect(() => {
    const el = capRef.current;
    if (!el || reduced.current) return;
    const items = el.querySelectorAll("[data-cap]");
    gsap.fromTo(items, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.1, stagger: 0.07, ease: "expo.out", delay: 0.45 });
  }, [index]);

  // Scroll-linked exit: the picture drifts and scales against the scroll; the type lifts and fades.
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.to("[data-hero-bg]", {
        yPercent: 16,
        scale: 1.12,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true },
      });
      gsap.to("[data-hero-content]", {
        y: -90,
        opacity: 0,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top top", end: "70% top", scrub: true },
      });
    }, el);
    return () => ctx.revert();
  }, []);

  const cap = captions[index];

  return (
    <section ref={root} className="surface-night relative isolate h-[100svh] min-h-[620px] overflow-hidden" aria-label="ONE-X-DESTINY — opening">
      <div data-hero-bg className="absolute inset-0 -z-10 will-change-transform">
        {slides.map((s, i) => (
          <div
            key={captions[i]?.slug ?? i}
            ref={(n) => {
              layers.current[i] = n;
            }}
            className="absolute inset-0"
            style={i === 0 ? { zIndex: 1, opacity: 0 } : { visibility: "hidden", opacity: 0 }}
          >
            <div className="absolute inset-0 will-change-transform">{s}</div>
          </div>
        ))}
        <div className="scrim-hero absolute inset-0 z-[3]" />
      </div>

      <div data-hero-content className="wrap relative z-10 flex h-full flex-col justify-end pb-6 pt-24 sm:pb-8 lg:pb-10">
        <HeroType />

        <div className="mt-6 flex flex-col gap-5 border-t border-ivory/20 pt-4 sm:mt-8 sm:pt-5 lg:flex-row lg:items-end lg:justify-between">
          <div ref={capRef} className="grid gap-1.5" aria-live="polite">
            <p className="overflow-hidden py-0.5">
              <span data-cap className="t-meta block text-champagne">
                Destination {cap.number} · {cap.coordinates}
              </span>
            </p>
            <p className="overflow-hidden py-0.5">
              <Link data-cap href={`/destinations/${cap.slug}/`} className="group inline-flex items-baseline gap-3 font-[family-name:var(--font-display)] text-[1.5rem] font-extralight leading-tight text-ivory sm:text-[1.85rem]">
                {cap.city}
                <span className="t-meta !text-[0.6875rem] text-ivory/70">{cap.region}</span>
                <Icon name="arrow" size={18} className="translate-y-[2px] transition-transform duration-500 group-hover:translate-x-1.5" />
              </Link>
            </p>
          </div>

          <ol className="flex items-center gap-2" aria-label="Choose a destination">
            {captions.map((c, i) => (
              <li key={c.slug}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show ${c.city}`}
                  aria-current={i === index}
                  className="group grid h-10 w-9 items-center sm:w-12"
                >
                  <span className="relative block h-px w-full bg-ivory/25">
                    <span
                      key={i === index ? `on-${index}` : `off-${i}`}
                      className="absolute inset-y-0 left-0 block h-px w-full origin-left bg-champagne"
                      style={
                        i === index
                          ? { animation: `heroTick ${HOLD}ms linear forwards` }
                          : { transform: "scaleX(0)" }
                      }
                    />
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <style>{`@keyframes heroTick{from{transform:scaleX(0)}to{transform:scaleX(1)}}@media (prefers-reduced-motion:reduce){[data-hero-content] span[style*="heroTick"]{animation:none!important;transform:scaleX(1)!important}}`}</style>
    </section>
  );
}

/** The fixed brand statement that sits over every cut. */
function HeroType() {
  const ref = useRef<HTMLDivElement>(null);
  const { open: openPlanner } = usePlanner();

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Reduced motion: just ensure everything is visible
      if (ref.current) ref.current.removeAttribute("data-hero-type-pending");
      return;
    }
    if (hasVisitedPage("home-hero")) {
      // Already animated — just make sure items are visible
      el.removeAttribute("data-hero-type-pending");
      return;
    }
    recordVisitedPage("home-hero");

    const lines = el.querySelectorAll(".hero-line > span");
    const sub = el.querySelectorAll("[data-sub]");

    // Remove CSS guard — GSAP owns these from now on
    el.removeAttribute("data-hero-type-pending");

    gsap.fromTo(lines, { yPercent: 118 }, { yPercent: 0, duration: 1.5, stagger: 0.12, ease: "expo.out", delay: 0.25 });
    gsap.fromTo(sub, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2, stagger: 0.1, ease: "expo.out", delay: 0.9 });
  }, []);

  return (
    <div ref={ref} data-hero-type-pending="" className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-14">
      <h1 className="t-display-hero">
        <span className="hero-line"><span>Places worth</span></span>{" "}
        <span className="hero-line"><span><em>keeping.</em></span></span>
      </h1>
      <div className="grid max-w-md gap-5 pb-1.5">
        <p data-sub className="text-[1.0625rem] leading-relaxed text-ivory/85">
          Six places across India, taken slowly. Fixed dates, small groups, a Host on the ground, and a numbered card to keep.
        </p>
        <div data-sub className="flex flex-col gap-3 sm:flex-row">
          <Link href="/destinations/" className="btn btn-primary-night">Explore the collection</Link>
          <button
            type="button"
            onClick={() => openPlanner()}
            className="planner-pill"
          >
            <span aria-hidden className="text-[0.85em]">✦</span>
            Find my trip
          </button>
        </div>
      </div>
    </div>
  );
}
