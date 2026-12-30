"use client";

import { memo } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Icon } from "@/components/ui/Icon";
import { PlaceName } from "./PlaceName";
import { TripRating } from "./TripRating";
import { getDestination } from "@/data/destinations";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { Destination, OriginCity, Trip } from "@/data/types";
import { originName } from "@/data/origins";
import { dateRangeTitle, rupees, year } from "@/lib/format";

export interface EditorialTripCardProps {
  /** Looks up the rating guests gave this trip. */
  tripSlug: string;
  title: string;
  href: string;
  badge: string;
  destination: Destination;
  datesLine: string;
  days: number;
  originsLine: string;
  price: string;
  priority?: boolean;
  sizes?: string;
}

/**
 * Shared editorial trip card used identically across the Homepage rail,
 * /search/ Featured rail, /search/ results, /tours/, /vacations/,
 * /destinations/, and /account/saved/.
 */
export function TripEditorialCard({
  tripSlug,
  title,
  href,
  badge,
  destination,
  datesLine,
  days,
  originsLine,
  price,
  priority = false,
  sizes = "(min-width:1280px) 30vw, (min-width:640px) 46vw, 94vw",
}: EditorialTripCardProps) {

  return (
    <article className="oxd-card oxd-card--interactive photo-zoom group relative flex h-full flex-col">
      {/* Full-card accessible link overlay */}
      <Link
        href={href}
        aria-label={`Explore ${title}`}
        className="absolute inset-0 z-[15] rounded-[26px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2"
      />

      {/* Upper Visual Stage */}
      <div data-move={`photo:${tripSlug}`} className="oxd-card__media relative aspect-[4/3.6] w-full overflow-hidden">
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

        {/* Top Bar: Type Badge */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-white/25 bg-night-900/65 px-3 py-1 text-[0.6875rem] font-semibold tracking-wide text-ivory lg:bg-night-900/55 lg:backdrop-blur-md">
            {badge}
          </span>

        </div>

        {/* Bottom Overlay: Dates + Duration, Title */}
        <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 z-10 grid gap-1.5">
          <p className="text-[0.72rem] font-medium tracking-wide text-ivory/85">
            {datesLine} · {days} {days === 1 ? "day" : "days"}
          </p>

          <h3 className="font-[family-name:var(--font-display)] text-[1.35rem] sm:text-[1.48rem] font-normal leading-[1.12] tracking-[-0.01em] text-white line-clamp-2">
            <PlaceName title={title} moveId={tripSlug} />
          </h3>
        </div>
      </div>

      {/* Lower Brand Paper Body */}
      <div className="pointer-events-none flex flex-1 flex-col justify-between gap-3 px-2.5 pb-2 pt-3">
        <div className="flex items-center gap-2 text-[0.8rem] font-medium text-ink-soft">
          <Icon name="plane" size={14} strokeWidth={1.8} className="shrink-0 text-ink-muted" />
          <span className="min-w-0 flex-1 truncate">{originsLine}</span>
          <TripRating tripSlug={tripSlug} />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-paper-line pt-3">
          <div className="grid">
            <span data-move={`price:${tripSlug}`} className="font-price inline-block justify-self-start text-[1.18rem] font-bold leading-none tracking-tight text-ink">
              {price}
            </span>
            <span className="mt-1 text-[0.7rem] font-medium text-ink-muted">per person</span>
          </div>

          <span
            aria-hidden="true"
            className="inline-flex items-center gap-1.5 rounded-xl border border-paper-line bg-paper-50 px-3.5 py-2 text-xs font-semibold text-ink transition-all duration-quick group-hover:border-crimson group-hover:bg-crimson group-hover:text-ivory"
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
  hrefQuery,
}: {
  trip: Trip;
  origin?: OriginCity;
  priority?: boolean;
  hrefQuery?: string;
}) {
  const dest = getDestination(trip.destination);
  const next = nextDeparture(trip, origin);
  const price = priceFrom(trip, origin);
  const ownWay = isOwnWay(trip);

  const openOrigins = next
    ? next.departure.origins.filter((o) => o.status === "open" || o.status === "confirmed")
    : [];

  const datesLine = next
    ? `${dateRangeTitle(next.departure.start, next.departure.end)} ${year(next.departure.start)}`
    : "Upcoming dates";

  const originsLine = ownWay
    ? "Make your own way"
    : origin
      ? `From ${originName(origin)}`
      : openOrigins.length > 0
        ? `From ${openOrigins.map((o) => originName(o.city)).join(" · ")}`
        : "Multiple cities";

  const baseHref = tripPath(trip);
  const href = hrefQuery ? `${baseHref}?${hrefQuery}` : baseHref;

  return (
    <TripEditorialCard
      tripSlug={trip.slug}
      title={trip.name}
      href={href}
      badge={trip.type === "tour" ? "Small group tour" : "Stay-led vacation"}
      destination={dest}
      datesLine={datesLine}
      days={trip.days}
      originsLine={originsLine}
      price={price ? rupees(price) : "—"}
      priority={priority}
    />
  );
});
