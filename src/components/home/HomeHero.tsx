"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The home opener. Club-first: the society, not a destination grid.
 *
 * Four "chapters" of self-hosted Unsplash photography crossfade under a
 * fixed headline — the mountain, the fort, the fire, the table — so the
 * page says "expeditions and evenings" before it says a word about trips.
 * The active frame drifts slowly (Ken Burns). Under reduced motion the
 * first frame holds still and nothing auto-advances.
 */
const CHAPTERS = [
  { src: "/media/home/peaks-above-cloud", caption: "Above the cloud line", where: "Expeditions · The high passes", pos: "60% center" },
  { src: "/media/home/amer-fort", caption: "A fort, after the crowds", where: "The Atlas · Rajasthan", pos: "55% center" },
  { src: "/media/home/campfire-circle", caption: "The night kept for a fire", where: "Fireside · On every Expedition", pos: "55% 60%" },
  { src: "/media/home/candlelit-gathering", caption: "A room worth being in", where: "Gatherings · Your own city", pos: "40% center" },
];

const HOLD = 6500;

export function HomeHero() {
  const [active, setActive] = useState(0);
  const [reduced, setReduced] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => setActive((p) => (p + 1) % CHAPTERS.length), HOLD);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    if (!mq.matches) start();
    const onVis = () => (document.hidden ? timer.current && clearInterval(timer.current) : !mq.matches && start());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (timer.current) clearInterval(timer.current);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [start]);

  const go = (i: number) => {
    setActive(i);
    if (!reduced) start();
  };

  return (
    <section
      aria-label="ONE-X-DESTINY — a private travel society"
      className="surface-night relative isolate flex min-h-[100svh] flex-col overflow-hidden"
    >
      {/* ── Frames ─────────────────────────────────────────────── */}
      <div aria-hidden className="absolute inset-0 -z-20">
        {CHAPTERS.map((c, i) => (
          <div
            key={c.src}
            className="absolute inset-0 transition-opacity duration-[1600ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
            style={{ opacity: i === active ? 1 : 0 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${c.src}.webp`}
              srcSet={`${c.src}-sm.webp 960w, ${c.src}.webp 2000w`}
              sizes="100vw"
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : undefined}
              className={`h-full w-full object-cover ${i === active && !reduced ? "hero-drift" : ""}`}
              style={{ objectPosition: c.pos }}
            />
          </div>
        ))}
      </div>

      {/* Legibility: heavy at the foot and the left, open in the middle. */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night-900 via-night-900/45 to-night-900/40" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900/75 via-night-900/20 to-transparent" />
      <div aria-hidden className="hero-grain absolute inset-0 -z-10 opacity-[0.07] mix-blend-overlay" />

      {/* ── Copy ───────────────────────────────────────────────── */}
      <div className="wrap flex flex-1 flex-col justify-end pb-10 pt-32 sm:pb-14 lg:pb-16">
        <div className="hero-copy grid max-w-[54rem] gap-6 lg:gap-8">
          <p className="t-meta flex flex-wrap items-center gap-x-3 gap-y-1 text-champagne" style={{ ["--d" as string]: "0ms" }}>
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-champagne" />
            A private travel society
            <span className="hidden text-ivory/40 sm:inline">·</span>
            <span className="basis-full text-ivory/70 sm:basis-auto">Batch Nº 001 now forming</span>
          </p>

          <h1
            className="font-[family-name:var(--font-display)] text-[clamp(2.9rem,8.4vw,6.6rem)] font-extralight leading-[0.98] tracking-[-0.025em] text-ivory"
            style={{ ["--d" as string]: "120ms" }}
          >
            Some places you visit.
            <br />
            <em className="italic text-champagne">Some you&rsquo;re let into.</em>
          </h1>

          <p className="max-w-[46ch] text-[1.0625rem] leading-relaxed text-ivory/80 lg:text-[1.125rem]" style={{ ["--d" as string]: "240ms" }}>
            Hosted expeditions, stay-led escapes and evenings in your own city — for people who travel slowly, notice
            details and return often. Membership is earned on the road, never bought.
          </p>

          <div className="flex flex-wrap gap-3 pt-1" style={{ ["--d" as string]: "360ms" }}>
            <Link href="/club/#join" className="btn btn-primary-night">
              Request an invitation
            </Link>
            <a href="#society" className="btn btn-ghost-night">
              Step inside
            </a>
          </div>
        </div>

        {/* ── Chapter rail ─────────────────────────────────────── */}
        <div className="mt-12 grid grid-cols-4 gap-3 border-t border-ivory/15 pt-4 sm:gap-6 lg:mt-16">
          {CHAPTERS.map((c, i) => (
            <button
              key={c.src}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show: ${c.caption}`}
              aria-pressed={i === active}
              className="group grid gap-2 text-left"
            >
              <span className="relative block h-px w-full overflow-hidden bg-ivory/20">
                <span
                  key={i === active ? `on-${active}` : "off"}
                  className={`absolute inset-y-0 left-0 bg-champagne ${
                    i === active ? (reduced ? "w-full" : "hero-progress") : i < active ? "w-full opacity-40" : "w-0"
                  }`}
                  style={{ ["--hold" as string]: `${HOLD}ms` }}
                />
              </span>
              <span className={`t-meta hidden transition-colors sm:block ${i === active ? "text-ivory" : "text-ivory/45 group-hover:text-ivory/75"}`}>
                0{i + 1} · {c.caption}
              </span>
              <span className={`hidden text-[0.75rem] transition-colors lg:block ${i === active ? "text-ivory-muted" : "text-ivory/30"}`}>
                {c.where}
              </span>
            </button>
          ))}
        </div>
        <p className="t-meta mt-3 text-ivory/70 sm:hidden" aria-live="polite">
          0{active + 1} · {CHAPTERS[active].caption}
        </p>
      </div>
    </section>
  );
}
