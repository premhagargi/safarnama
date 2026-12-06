"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Icon } from "@/components/ui/Icon";
import { getDestination } from "@/data/destinations";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { Destination, OriginCity, Trip } from "@/data/types";
import { originName } from "@/data/origins";
import { dateRange, rupees, year } from "@/lib/format";

function seatStatus(seats: number) {
  if (seats <= 0) {
    return {
      text: "Waitlist only",
      dotClass: "bg-ivory-muted",
    };
  }
  if (seats <= 3) {
    return {
      text: `${seats} seat${seats === 1 ? "" : "s"} remaining`,
      dotClass: "bg-amber-400 animate-pulse",
    };
  }
  return {
    text: `${seats} seats remaining`,
    dotClass: "bg-ok-night",
  };
}

export interface EditorialTripCardProps {
  title: string;
  href: string;
  badge: string;
  destination: Destination;
  datesLine: string;
  days: number;
  originsLine: string;
  price: string;
  seats: number;
  seatsLoading?: boolean;
  priority?: boolean;
  sizes?: string;
}

/**
 * Shared editorial trip card (used on the Homepage rail and all Trip listings):
 * - ONEX warm white/paper frame (#FFFDF9 / #FFFFFF with #E0D2C0 hairlines)
 * - Upper photo stage with frosted type badge, wishlist toggle, bottom scrim,
 *   date/duration line, display title, and live remaining-seats indicator
 * - Lower paper metadata footer with departure origins, per-person fare, and Explore CTA
 */
export function TripEditorialCard({
  title,
  href,
  badge,
  destination,
  datesLine,
  days,
  originsLine,
  price,
  seats,
  seatsLoading = false,
  priority = false,
  sizes = "(min-width:1280px) 30vw, (min-width:640px) 46vw, 94vw",
}: EditorialTripCardProps) {
  const [saved, setSaved] = useState(false);
  const seatInfo = seatStatus(seats);

  return (
    <article className="oxd-card oxd-card--interactive photo-zoom group relative flex h-full flex-col">
      {/* Upper Visual Stage */}
      <div className="oxd-card__media relative aspect-[4/3.6] w-full overflow-hidden">
        <Scene
          destination={destination}
          orientation="landscape"
          priority={priority}
          sizes={sizes}
          decorative
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Atmospheric top & bottom scrims for crisp legibility over any photograph */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-night-900/50 via-transparent to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-night-900/92 via-night-900/45 to-transparent"
        />

        {/* Top Bar: Frosted Type Badge + Save Heart */}
        <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-white/25 bg-night-900/55 px-3 py-1 text-[0.6875rem] font-semibold tracking-wide text-ivory backdrop-blur-md">
            {badge}
          </span>

          <button
            type="button"
            aria-label={saved ? `Remove ${title} from saved trips` : `Save ${title}`}
            aria-pressed={saved}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSaved((v) => !v);
            }}
            className={`relative z-20 grid h-8 w-8 place-items-center rounded-xl border backdrop-blur-md transition-colors cursor-pointer ${
              saved
                ? "border-crimson bg-crimson text-ivory"
                : "border-white/25 bg-night-900/45 text-ivory hover:border-white/55 hover:bg-night-900/65"
            }`}
          >
            <svg
              width={15}
              height={15}
              viewBox="0 0 24 24"
              fill={saved ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth={1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
          </button>
        </div>

        {/* Bottom Overlay: Dates + Duration, Title, Live Seats */}
        <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 z-10 grid gap-1.5">
          <p className="text-[0.72rem] font-medium tracking-wide text-ivory/85">
            {datesLine} · {days} {days === 1 ? "day" : "days"}
          </p>

          <h3 className="font-[family-name:var(--font-display)] text-[1.35rem] sm:text-[1.48rem] font-normal leading-[1.12] tracking-[-0.01em] text-white line-clamp-2">
            <Link
              href={href}
              className="pointer-events-auto after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2"
            >
              {title}
            </Link>
          </h3>

          {seatsLoading ? (
            <span
              aria-hidden="true"
              className="oxd-skeleton inline-block h-4 w-32 rounded-full opacity-60"
            />
          ) : (
            <p className="flex items-center gap-1.5 text-[0.75rem] font-medium text-ivory/95">
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${seatInfo.dotClass}`} />
              <span>{seatInfo.text}</span>
            </p>
          )}
        </div>
      </div>

      {/* Lower Brand Paper Body */}
      <div className="flex flex-1 flex-col justify-between gap-3 px-2.5 pb-2 pt-3">
        <div className="flex items-center gap-2 text-[0.8rem] font-medium text-ink-soft">
          <svg
            width={14}
            height={14}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0 text-ink-muted"
            aria-hidden="true"
          >
            <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
          </svg>
          <span className="truncate">{originsLine}</span>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-paper-line pt-3">
          <div className="grid">
            <span className="font-[family-name:var(--font-mono)] text-[1.18rem] font-bold leading-none tracking-tight text-ink tnum">
              {price}
            </span>
            <span className="mt-1 text-[0.7rem] font-medium text-ink-muted">per person</span>
          </div>

          <span
            aria-hidden="true"
            className="inline-flex items-center gap-1.5 rounded-xl border border-paper-line bg-paper-50 px-3.5 py-2 text-xs font-semibold text-ink transition-all duration-200 group-hover:border-crimson group-hover:bg-crimson group-hover:text-ivory"
          >
            <span>Explore</span>
            <Icon name="arrow" size={13} />
          </span>
        </div>
      </div>
    </article>
  );
}

export const TripCard = memo(function TripCard({
  trip,
  origin,
  priority = false,
}: {
  trip: Trip;
  origin?: OriginCity;
  priority?: boolean;
}) {
  const dest = getDestination(trip.destination);
  const next = nextDeparture(trip, origin);
  const price = priceFrom(trip, origin);
  const ownWay = isOwnWay(trip);

  const openOrigins = next
    ? next.departure.origins.filter((o) => o.status === "open" || o.status === "confirmed")
    : [];

  const datesLine = next
    ? `${dateRange(next.departure.start, next.departure.end)} ${year(next.departure.start)}`
    : "Upcoming dates";

  const originsLine = ownWay
    ? "Make your own way"
    : origin
      ? `From ${originName(origin)}`
      : openOrigins.length > 0
        ? `From ${openOrigins.map((o) => originName(o.city)).join(" · ")}`
        : "Multiple cities";

  const seats = origin
    ? (next?.origin.seatsAvailable ?? 0)
    : openOrigins.reduce((sum, o) => sum + o.seatsAvailable, 0);

  return (
    <TripEditorialCard
      title={trip.name}
      href={tripPath(trip)}
      badge={trip.type === "tour" ? "Small group tour" : "Stay-led vacation"}
      destination={dest}
      datesLine={datesLine}
      days={trip.days}
      originsLine={originsLine}
      price={price ? rupees(price) : "—"}
      seats={seats}
      priority={priority}
    />
  );
});
