"use client";

import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import Link from "next/link";
import { Suspense, useEffect, useRef } from "react";
import { withGsap } from "@/lib/gsap-later";
import { Icon } from "@/components/ui/Icon";
import { HeroSearchBar } from "./HeroSearchBar";

/**
 * Home opener. Clear, natural Himalayan travel photograph with clean centered
 * editorial typography, two brand pill CTAs, and the floating glassmorphism search bar.
 */
const HERO_PHOTO = {
  src: "/media/home/hero-travel-valley.webp",
  pos: "50% 42%",
};

function ArrowUpRightCircle({ variant = "crimson" }: { variant?: "crimson" | "ivory" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-7 w-7 place-items-center rounded-full transition-transform duration-quick group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
        variant === "crimson" ? "bg-crimson text-ivory" : "bg-ivory text-night-900"
      }`}
    >
      <Icon name="arrowUpRight" size={14} strokeWidth={2.2} />
    </span>
  );
}

/**
 * As the page scrolls away from the opener, the photo pulls back into a
 * rounded frame and sinks slower than the page, and the words lift off, so
 * the next section reads as sliding over it. Tied to the scroll position;
 * nothing moves with reduced motion.
 */
function useHeroScroll() {
  const section = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const copy = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = section.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return withGsap(({ gsap }) => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: 0.5 },
        });
        tl.fromTo(frame.current, { clipPath: "inset(0% 0% 0% 0% round 0px)" }, { clipPath: "inset(7% 4% 14% 4% round 32px)" }, 0)
          .fromTo(photo.current, { yPercent: 0, scale: 1.04 }, { yPercent: 14, scale: 1.14 }, 0)
          .fromTo(copy.current, { y: 0, opacity: 1 }, { y: -90, opacity: 0, ease: "power1.in" }, 0);
      }, el);
      return () => ctx.revert();
    });
  }, []);

  return { section, frame, photo, copy };
}

export function HomeHero() {
  const { section, frame, photo, copy } = useHeroScroll();
  return (
    <section
      ref={section}
      aria-label="One X Destiny — a members' travel club"
      className="surface-night relative z-20 isolate flex min-h-[82svh] md:min-h-[84svh] items-center justify-center overflow-x-clip bg-night-900"
    >
      {/* Clear, Natural Travel Landscape Hero Photo */}
      <div ref={frame} aria-hidden className="absolute inset-0 -z-20 overflow-hidden will-change-[clip-path]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={photo}
          src={HERO_PHOTO.src}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover"
          // A touch larger from the first paint: the scroll effect starts from there, and comes in later.
          style={{ objectPosition: HERO_PHOTO.pos, transform: "scale(1.04)" }}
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
      <div className="wrap relative z-10 flex flex-col items-center text-center pt-20 pb-28 md:pt-28 md:pb-24 lg:pb-28">
        <div ref={copy} className="hero-copy flex max-w-3xl flex-col items-center gap-4 sm:gap-5">
          <h1
            className="hero-title font-[family-name:var(--font-display)] text-[clamp(2.2rem,4.5vw,3.65rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ivory drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)]"
            style={{ ["--d" as string]: "0ms" }}
          >
            <span className="mask-line">
              <span style={{ animationDelay: "120ms" }}>Some places you visit.</span>
            </span>
            <span className="mask-line">
              <em className="font-normal italic text-ivory/95" style={{ animationDelay: "260ms" }}>
                Some you&rsquo;re let into.
              </em>
            </span>
          </h1>

          <p
            className="max-w-[46ch] text-[0.975rem] sm:text-[1.0625rem] leading-relaxed text-ivory/95 drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)]"
            style={{ ["--d" as string]: "100ms" }}
          >
            One X Destiny runs hosted small-group tours and stay-led vacations across India &amp; beyond.
          </p>

          <div
            className="flex flex-wrap items-center justify-center gap-3.5 pt-2"
            style={{ ["--d" as string]: "180ms" }}
          >
            <Link
              href="/tours/"
              className="group inline-flex items-center gap-3 rounded-full bg-ivory py-2 pl-6 pr-2.5 text-sm font-semibold text-night-900 shadow-[0_12px_32px_rgba(39,38,45,0.32)] transition-transform duration-quick hover:-translate-y-0.5 hover:bg-paper-0 focus-visible:outline-2 focus-visible:outline-champagne focus-visible:outline-offset-2"
            >
              <span>Browse tours</span>
              <ArrowUpRightCircle variant="crimson" />
            </Link>
            <Link
              href="/club/"
              className="group inline-flex items-center gap-3 rounded-full border border-ivory/45 bg-night-900/35 py-2 pl-6 pr-2.5 text-sm font-semibold text-ivory backdrop-blur-md transition-all duration-quick hover:-translate-y-0.5 hover:border-ivory/75 hover:bg-night-900/55 focus-visible:outline-2 focus-visible:outline-champagne focus-visible:outline-offset-2"
            >
              <span>Join the club</span>
              <ArrowUpRightCircle variant="ivory" />
            </Link>
          </div>
        </div>
      </div>

      {/* Search sits half on the photo, half on the page below; on phones inside the photo, and it goes to the search page. */}
      <div className="absolute inset-x-0 bottom-5 z-30 mx-auto w-[calc(100%-28px)] max-w-[1200px] md:bottom-0 md:translate-y-1/2 md:w-[calc(100%-104px)]">
        <Link
          href="/search/"
          className="flex min-h-14 items-center gap-3.5 rounded-full border border-paper-line bg-paper-0 px-5 text-base text-ink-soft shadow-[0_18px_40px_-16px_rgb(39_38_45/0.4)] transition-transform active:scale-[0.985] md:hidden"
        >
          <HouseIcon name="search" size={21} className="flex-none text-ink" />
          Where do you want to go?
        </Link>
        <div className="hidden md:block">
          <Suspense>
            <HeroSearchBar />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
