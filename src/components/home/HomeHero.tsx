"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Home opener. A few photographs crossfade under one short headline.
 * No captions, no rail — just the image, the line, and two clear actions.
 */
const PHOTOS = [
  { src: "/media/home/peaks-above-cloud", pos: "60% center" },
  { src: "/media/home/amer-fort", pos: "55% center" },
  { src: "/media/home/the-boat", pos: "center 55%" },
  { src: "/media/home/candlelit-gathering", pos: "40% center" },
];

const HOLD = 6000;

export function HomeHero() {
  const [active, setActive] = useState(0);
  const [reduced, setReduced] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => setActive((p) => (p + 1) % PHOTOS.length), HOLD);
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

  return (
    <section
      aria-label="ONE-X-DESTINY — a members' travel club"
      className="surface-night relative isolate flex min-h-[92svh] items-end overflow-hidden"
    >
      {/* Photos */}
      <div aria-hidden className="absolute inset-0 -z-20">
        {PHOTOS.map((p, i) => (
          <div
            key={p.src}
            className="absolute inset-0 transition-opacity duration-[1600ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
            style={{ opacity: i === active ? 1 : 0 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${p.src}.webp`}
              srcSet={`${p.src}-sm.webp 960w, ${p.src}.webp 2000w`}
              sizes="100vw"
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : undefined}
              className={`h-full w-full object-cover ${i === active && !reduced ? "hero-drift" : ""}`}
              style={{ objectPosition: p.pos }}
            />
          </div>
        ))}
      </div>

      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night-900 via-night-900/45 to-night-900/30" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900/70 via-transparent to-transparent" />

      {/* Copy — short */}
      <div className="wrap relative z-10 pb-16 pt-32 sm:pb-20 lg:pb-24">
        <div className="hero-copy grid max-w-[40rem] gap-6">
          <p className="t-meta flex items-center gap-2.5 text-champagne" style={{ ["--d" as string]: "0ms" }}>
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-champagne" />
            A members&rsquo; travel club · Batch Nº 001
          </p>

          <h1
            className="font-[family-name:var(--font-display)] text-[clamp(2.4rem,5vw,4.25rem)] font-extralight leading-[1.05] tracking-[-0.02em] text-ivory"
            style={{ ["--d" as string]: "100ms" }}
          >
            Some places you visit.
            <br />
            <em className="italic text-champagne">Some you&rsquo;re let into.</em>
          </h1>

          <p className="max-w-[34ch] text-[1.0625rem] leading-relaxed text-ivory/80" style={{ ["--d" as string]: "200ms" }}>
            Small-group tours, stay-led vacations and members&rsquo; events across India.
          </p>

          <div className="flex flex-wrap gap-3 pt-1" style={{ ["--d" as string]: "300ms" }}>
            <Link href="/tours/" className="btn btn-primary-night">
              Browse tours
            </Link>
            <Link href="/club/" className="btn btn-ghost-night">
              Join the club
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
