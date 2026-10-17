"use client";

import { Card3D } from "@/components/card/Card3D";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { Meridian } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { CAMPAIGN_CONFIG } from "@/lib/campaign";
import { getDestination } from "@/data/destinations";

/**
 * Premium Launch Announcement Hero
 *
 * Centrepiece of the launch campaign experience.
 * Features:
 * - Launch status badge: "EXCLUSIVE ACCESS · COMING SOON"
 * - Primary Headline: "An exclusive experience is on the way."
 * - Supporting Statement: "Sign up now for early-bird access to our exclusive experience."
 * - The interactive 3D Founding Member Destination Card with real-time foil tilt
 * - Direct action link to the QR Invitation station
 */
export function LaunchHero() {
  const dest = getDestination("hampi");

  const foundingCard: CardData = {
    destination: dest,
    tripName: "The Inaugural Journey",
    year: "2026",
    traveller: "Priority Member",
    member: "OXD-FOUNDING-01",
    dates: "Private Launch · 2026",
    from: "Bengaluru",
    serial: "001 / 0012",
  };

  return (
    <section
      className="surface-night relative isolate overflow-hidden pt-8 pb-16 md:pt-14 md:pb-24 lg:pt-16 lg:pb-32"
      aria-labelledby="launch-hero-title"
    >
      {/* Atmosphere: Graticule Grid + Gilded Nebula Glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {/* Graticule */}
        <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,#e8e0d2_1px,transparent_1px),linear-gradient(to_bottom,#e8e0d2_1px,transparent_1px)] [background-size:80px_80px] [mask-image:radial-gradient(ellipse_at_65%_45%,black,transparent_80%)]" />
        {/* Champagne Nebula Glow */}
        <div className="absolute right-[-15%] top-[-25%] h-[100vmin] w-[100vmin] rounded-full bg-[radial-gradient(circle,rgb(199_168_107/0.18),rgb(22_35_63/0.3)_50%,transparent_75%)] blur-3xl" />
        {/* Soft Vignette Gradient */}
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-night-900 to-transparent" />
      </div>

      <div className="wrap">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14 xl:gap-20">
          {/* Left Column: Monolithic Campaign Typography & Messaging (Col span 7) */}
          <div className="grid gap-6 lg:col-span-7 lg:gap-8">
            {/* Status Label + Eyebrow */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-sm border border-champagne/40 bg-night-800/90 px-3 py-1 backdrop-blur-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
                <span className="t-meta !text-[0.6875rem] !tracking-[0.18em] text-champagne">
                  {CAMPAIGN_CONFIG.statusBadge}
                </span>
              </span>

              <span className="t-meta hidden !text-[0.6875rem] !tracking-[0.18em] text-ivory-muted/70 sm:inline">
                {CAMPAIGN_CONFIG.eyebrowPhrase}
              </span>
            </div>

            {/* Meridian Coordinates Header */}
            <Meridian lead end className="max-w-lg text-champagne">
              BENGALURU · {CAMPAIGN_CONFIG.cohortTag}
            </Meridian>

            {/* Primary Headline (Required Core Statement 1) */}
            <h1
              id="launch-hero-title"
              className="font-[family-name:var(--font-display)] text-[clamp(2.75rem,7.5vw,5.75rem)] font-medium leading-[0.94] tracking-[-0.02em] text-ivory"
            >
              An exclusive experience{" "}
              <span className="block italic font-normal text-champagne">
                is on the way.
              </span>
            </h1>

            {/* Supporting Statement (Required Core Statement 2) */}
            <p className="measure text-[clamp(1.125rem,2vw,1.35rem)] font-normal leading-[1.5] text-ivory/90">
              Sign up now for early-bird access to our exclusive experience.
            </p>

            {/* Editorial Campaign Context */}
            <p className="measure text-[0.9375rem] leading-relaxed text-ivory-muted">
              ONE-X-DESTINY is preparing a new standard of unhurried travel through South India.
              Departures on fixed dates from Bengaluru, private cohorts capped at twelve guests,
              and a Host on the ground. Every journey concludes with an engraved Destination Card.
            </p>

            {/* CTAs */}
            <div className="flex flex-col gap-3.5 pt-2 sm:flex-row sm:items-center">
              <a
                href="#priority-invitation"
                className="btn btn-primary-night !px-7 !text-[0.8125rem]"
              >
                Claim Priority Access <Icon name="arrow" size={16} />
              </a>
              <a
                href="#horizons-title"
                className="btn btn-ghost-night !px-6 !text-[0.8125rem]"
              >
                Explore The Seven Horizons
              </a>
            </div>

            {/* Campaign Credentials Ledger */}
            <div className="grid grid-cols-3 gap-4 border-t border-night-line pt-6 text-ivory-muted">
              <div>
                <span className="font-[family-name:var(--font-display)] text-[1.4rem] font-semibold leading-tight text-ivory sm:text-[1.75rem]">
                  07
                </span>
                <span className="t-meta block mt-0.5 !text-[0.625rem] !tracking-wider text-champagne">
                  Curated Horizons
                </span>
              </div>
              <div>
                <span className="font-[family-name:var(--font-display)] text-[1.4rem] font-semibold leading-tight text-ivory sm:text-[1.75rem]">
                  12
                </span>
                <span className="t-meta block mt-0.5 !text-[0.625rem] !tracking-wider text-champagne">
                  Guests Per Cohort
                </span>
              </div>
              <div>
                <span className="font-[family-name:var(--font-display)] text-[1.4rem] font-semibold leading-tight text-ivory sm:text-[1.75rem]">
                  001
                </span>
                <span className="t-meta block mt-0.5 !text-[0.625rem] !tracking-wider text-champagne">
                  Brass Keepsake
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Hero Visual Showcase (Col span 5) */}
          <div className="flex flex-col items-center justify-center lg:col-span-5">
            {/* 3D Destination Card Object */}
            <div className="relative w-full max-w-[280px] sm:max-w-[320px] lg:max-w-[360px]">
              {/* Card Label Eyebrow */}
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="t-meta !text-[0.625rem] !tracking-[0.16em] text-champagne">
                  THE FOUNDING OBJECT
                </span>
                <span className="t-meta !text-[0.625rem] text-ivory-muted/70">
                  INTERACTIVE 3D
                </span>
              </div>

              <Card3D
                label="the Founding Member Card"
                front={<CardFront data={foundingCard} idSuffix="launch-hero" />}
                back={<CardBack data={foundingCard} />}
              />

              <p className="mt-4 text-center text-[0.8125rem] italic text-ivory-muted">
                Turn over to inspect the founding member specification.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Atmospheric Campaign Coordinates Ticker Bar */}
      <div className="mt-16 border-y border-night-line bg-night-800/40 py-3 backdrop-blur-xs">
        <div className="wrap flex flex-wrap items-center justify-between gap-4 text-center text-ivory-muted">
          <span className="t-meta !text-[0.6875rem] !tracking-[0.2em] text-champagne">
            {CAMPAIGN_CONFIG.mantra}
          </span>
          <div className="hidden items-center gap-6 text-[0.75rem] md:flex">
            <span className="t-meta text-ivory-muted/70">BENGALURU 12.9716° N</span>
            <span aria-hidden className="text-champagne/40">·</span>
            <span className="t-meta text-ivory-muted/70">HAMPI 15.3350° N</span>
            <span aria-hidden className="text-champagne/40">·</span>
            <span className="t-meta text-ivory-muted/70">KABINI 11.9310° N</span>
            <span aria-hidden className="text-champagne/40">·</span>
            <span className="t-meta text-ivory-muted/70">COORG 12.4244° N</span>
          </div>
          <span className="t-meta !text-[0.6875rem] !tracking-[0.16em] text-ivory">
            PRIVATE PRIORITY REGISTRATION ACTIVE
          </span>
        </div>
      </div>
    </section>
  );
}
