"use client";

import Link from "next/link";
import { HeroSearchBar } from "./HeroSearchBar";

/**
 * Home opener. Clear, natural Himalayan travel photograph with clean centered
 * editorial typography, two brand pill CTAs, and the floating glassmorphism search bar.
 */
const HERO_PHOTO = {
  src: "/media/home/hero-travel-valley.jpg",
  pos: "50% 42%",
};

function ArrowUpRightCircle({ variant = "crimson" }: { variant?: "crimson" | "ivory" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-7 w-7 place-items-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
        variant === "crimson" ? "bg-crimson text-ivory" : "bg-ivory text-night-900"
      }`}
    >
      <svg
        width={13}
        height={13}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.3}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M7 17L17 7" />
        <path d="M9 7h8v8" />
      </svg>
    </span>
  );
}

export function HomeHero() {
  return (
    <section
      aria-label="ONE-X-DESTINY — a members' travel club"
      className="surface-night relative z-20 isolate flex min-h-[78svh] md:min-h-[84svh] items-center justify-center overflow-x-clip bg-night-900"
    >
      {/* Clear, Natural Travel Landscape Hero Photo */}
      <div aria-hidden className="absolute inset-0 -z-20 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HERO_PHOTO.src}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover"
          style={{ objectPosition: HERO_PHOTO.pos }}
        />
      </div>

      {/* Minimal neutral vignette only for crisp white/ivory type legibility — zero color hue */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-b from-black/28 via-transparent to-black/32"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.26)_0%,transparent_68%)]"
      />

      {/* Centered Hero Copy */}
      <div className="wrap relative z-10 flex flex-col items-center text-center pt-24 pb-20 md:pt-28 md:pb-24 lg:pb-28">
        <div className="hero-copy flex max-w-3xl flex-col items-center gap-4 sm:gap-5">
          <h1
            className="font-[family-name:var(--font-display)] text-[clamp(2.2rem,4.5vw,3.65rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ivory drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)]"
            style={{ ["--d" as string]: "0ms" }}
          >
            Some places you visit.
            <br />
            <em className="font-normal italic text-ivory/95">Some you&rsquo;re let into.</em>
          </h1>

          <p
            className="max-w-[46ch] text-[0.975rem] sm:text-[1.0625rem] leading-relaxed text-ivory/95 drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)]"
            style={{ ["--d" as string]: "100ms" }}
          >
            Hosted small-group tours, stay-led vacations and members&rsquo; events — fixed dates, one host throughout.
          </p>

          <div
            className="flex flex-wrap items-center justify-center gap-3.5 pt-2"
            style={{ ["--d" as string]: "180ms" }}
          >
            <Link
              href="/tours/"
              className="group inline-flex items-center gap-3 rounded-full bg-ivory py-2 pl-6 pr-2.5 text-sm font-semibold text-night-900 shadow-[0_12px_32px_rgba(39,38,45,0.32)] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-paper-0 focus-visible:outline-2 focus-visible:outline-champagne focus-visible:outline-offset-2"
            >
              <span>Browse tours</span>
              <ArrowUpRightCircle variant="crimson" />
            </Link>
            <Link
              href="/club/"
              className="group inline-flex items-center gap-3 rounded-full border border-ivory/45 bg-night-900/35 py-2 pl-6 pr-2.5 text-sm font-semibold text-ivory backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-ivory/75 hover:bg-night-900/55 focus-visible:outline-2 focus-visible:outline-champagne focus-visible:outline-offset-2"
            >
              <span>Join the club</span>
              <ArrowUpRightCircle variant="ivory" />
            </Link>
          </div>
        </div>
      </div>

      <HeroSearchBar />
    </section>
  );
}
