"use client";

import Link from "next/link";

/**
 * Home opener. One fixed hero photograph with crisp editorial copy and two clear actions.
 */
const HERO_PHOTO = {
  src: "/media/home/peaks-above-cloud",
  pos: "60% center",
};

export function HomeHero() {
  return (
    <section
      aria-label="ONE-X-DESTINY — a members' travel club"
      className="surface-night relative isolate flex min-h-[92svh] items-end overflow-hidden"
    >
      {/* Single Fixed Hero Photo */}
      <div aria-hidden className="absolute inset-0 -z-20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${HERO_PHOTO.src}.webp`}
          srcSet={`${HERO_PHOTO.src}-sm.webp 960w, ${HERO_PHOTO.src}.webp 2000w`}
          sizes="100vw"
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover"
          style={{ objectPosition: HERO_PHOTO.pos }}
        />
      </div>

      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night-900/90 via-night-900/40 to-night-900/25" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900/65 via-transparent to-transparent" />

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

          <p className="max-w-[34ch] text-[1.0625rem] leading-relaxed text-ivory/85" style={{ ["--d" as string]: "200ms" }}>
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
