"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { gsap, ScrollTrigger } from "@/lib/gsap";

export interface Moment {
  number: string;
  place: string;
  slug: string;
  title: string;
  line: string;
  when: string;
}

/**
 * Six hours that matter — storytelling driven by the scroll.
 *
 * The photograph is pinned; the words move. As each moment crosses the middle
 * of the screen it becomes the active one and the picture changes to its
 * destination: the incoming photo opens upward as a mask while the one beneath
 * counter-scales, so it reads as a cut between cameras. Between cuts the
 * active photograph keeps drifting with the scroll (a slow vertical parallax).
 *
 * Photographs are server-rendered children (portrait <Scene>s), one per moment.
 * Reduced motion: the active photo swaps instantly and nothing drifts.
 */
export function StoryScroll({ moments, children }: { moments: Moment[]; children: ReactNode }) {
  const pics = Children.toArray(children);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const prev = useRef(0);

  // Which moment is active: the one whose block spans the middle of the viewport.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      // Triggers sit on the text group itself: the photograph changes when the
      // *words* for the next moment reach the reading line, not when the empty
      // block around them does. The last-active moment stays until the next takes over.
      el.querySelectorAll<HTMLElement>("[data-moment]").forEach((m, i) => {
        ScrollTrigger.create({
          trigger: m,
          start: "top 64%",
          end: "bottom 36%",
          onToggle: (self) => self.isActive && setActive(i),
        });
      });
    }, el);
    return () => ctx.revert();
  }, []);

  // Cut to the active moment's photograph.
  useEffect(() => {
    const from = layers.current[prev.current];
    const to = layers.current[active];
    if (!to || prev.current === active) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      if (from) gsap.set(from, { autoAlpha: 0 });
      gsap.set(to, { autoAlpha: 1, clipPath: "none" });
    } else {
      const inner = to.firstElementChild as HTMLElement;
      gsap.set(to, { autoAlpha: 1, zIndex: 2 });
      if (from) gsap.set(from, { zIndex: 1 });
      gsap
        .timeline({ onComplete: () => from && gsap.set(from, { autoAlpha: 0 }) })
        .fromTo(to, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1, ease: "expo.inOut" }, 0)
        .fromTo(inner, { scale: 1.3 }, { scale: 1, duration: 1.6, ease: "expo.out" }, 0);
    }
    prev.current = active;
  }, [active]);

  // The active photograph drifts as the section scrolls past.
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-story-stack]",
        { yPercent: 3 },
        { yPercent: -3, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } }
      );
    }, el);
    return () => ctx.revert();
  }, []);

  const m = moments[active];

  return (
    <section ref={root} className="surface-night relative" aria-labelledby="moments-h">
      <div className="wrap grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
        {/* Pinned photograph */}
        <div className="sticky top-0 z-10 -mx-5 h-[56svh] sm:-mx-8 lg:mx-0 lg:h-[100svh]">
          <div className="relative h-full overflow-hidden lg:my-0 lg:py-[9svh]">
            <div className="relative h-full w-full overflow-hidden lg:mx-auto lg:max-w-[460px]">
              <div data-story-stack className="absolute inset-[-4%]">
                {pics.map((p, i) => (
                  <div
                    key={moments[i]?.slug ?? i}
                    ref={(n) => {
                      layers.current[i] = n;
                    }}
                    className="absolute inset-0"
                    style={i === 0 ? { zIndex: 1 } : { visibility: "hidden", opacity: 0 }}
                  >
                    <div className="absolute inset-0 will-change-transform">{p}</div>
                  </div>
                ))}
              </div>
              <div className="frame pointer-events-none absolute inset-0 z-[5]" aria-hidden />
              <div className="scrim-bottom pointer-events-none absolute inset-0 z-[4]" aria-hidden />
              <p className="t-meta absolute inset-x-5 bottom-5 z-[6] flex items-end justify-between text-ivory" aria-live="polite">
                <span>
                  {m.number} · {m.place}
                </span>
                <span className="text-champagne">{m.when}</span>
              </p>
            </div>
          </div>
        </div>

        {/* The words */}
        <div className="pb-[12svh] pt-10 lg:py-0">
          <header className="grid gap-5 lg:min-h-[70svh] lg:content-center">
            <p className="t-meta text-champagne">Six hours that matter</p>
            <h2 id="moments-h" className="t-display-m max-w-xl">
              We don&rsquo;t sell days. We build trips around <em className="font-normal italic text-champagne">the hours worth getting up for.</em>
            </h2>
          </header>
          <ol>
            {moments.map((mo, i) => (
              <li key={mo.slug} className="grid min-h-[60svh] content-center border-t border-night-line py-12 lg:min-h-[74svh]">
                <div data-moment className={`grid gap-4 transition-opacity duration-700 ${i === active ? "opacity-100" : "opacity-35"}`}>
                  <span className="t-meta text-champagne">
                    {mo.number} · {mo.when}
                  </span>
                  <h3 className="font-[family-name:var(--font-display)] text-[clamp(1.85rem,3.8vw,3rem)] font-extralight leading-[1.1]">{mo.title}</h3>
                  <p className="measure text-[1.0625rem] leading-relaxed text-ivory-muted">{mo.line}</p>
                  <Link href={`/destinations/${mo.slug}/`} className="link-arrow mt-2 justify-self-start text-ivory">
                    {mo.place}
                  </Link>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
