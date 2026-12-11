"use client";

import { memo } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Icon } from "@/components/ui/Icon";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { getDestination } from "@/data/destinations";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { Destination, OriginCity, Trip } from "@/data/types";
import { originName } from "@/data/origins";
import { dateRangeTitle, rupees, year } from "@/lib/format";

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
  slug: string;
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
 * Shared editorial trip card used identically across the Homepage rail,
 * /search/ Featured rail, /search/ results, /tours/, /vacations/,
 * /destinations/, and /account/saved/.
 */
export function TripEditorialCard({
  slug,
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
  const { isFavourite, toggleFavourite } = useFavourites();
  const saved = isFavourite(slug);
  const seatInfo = seatStatus(seats);

  return (
    <article className="oxd-card oxd-card--interactive photo-zoom group relative flex h-full flex-col">
      {/* Full-card accessible link overlay (sits above media & paper body, below the z-20 favourite button) */}
      <Link
        href={href}
        aria-label={`Explore ${title}`}
        className="absolute inset-0 z-[15] rounded-[26px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2"
      />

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

        {/* Top Bar: Frosted Type Badge + Persistent Favourite Toggle */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-white/25 bg-night-900/55 px-3 py-1 text-[0.6875rem] font-semibold tracking-wide text-ivory backdrop-blur-md">
            {badge}
          </span>

          <button
            type="button"
            aria-label={saved ? `Remove ${title} from favourites` : `Save ${title} to favourites`}
            aria-pressed={saved}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void toggleFavourite(slug, title);
            }}
            className={`pointer-events-auto relative z-20 grid h-8 w-8 place-items-center rounded-xl border backdrop-blur-md transition-colors cursor-pointer ${
              saved
                ? "border-crimson bg-crimson text-ivory"
                : "border-white/25 bg-night-900/45 text-ivory hover:border-white/55 hover:bg-night-900/65"
            }`}
          >
            <Icon name="heart" size={15} strokeWidth={2} filled={saved} />
          </button>
        </div>

        {/* Bottom Overlay: Dates + Duration, Title, Live Seats */}
        <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 z-10 grid gap-1.5">
          <p className="text-[0.72rem] font-medium tracking-wide text-ivory/85">
            {datesLine} · {days} {days === 1 ? "day" : "days"}
          </p>

          <h3 className="font-[family-name:var(--font-display)] text-[1.35rem] sm:text-[1.48rem] font-normal leading-[1.12] tracking-[-0.01em] text-white line-clamp-2">
            {title}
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
      <div className="pointer-events-none flex flex-1 flex-col justify-between gap-3 px-2.5 pb-2 pt-3">
        <div className="flex items-center gap-2 text-[0.8rem] font-medium text-ink-soft">
          <Icon name="plane" size={14} strokeWidth={1.8} className="shrink-0 text-ink-muted" />
          <span className="truncate">{originsLine}</span>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-paper-line pt-3">
          <div className="grid">
            <span className="font-price text-[1.18rem] font-bold leading-none tracking-tight text-ink">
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
  liveSeats,
  seatsLoading = false,
  hrefQuery,
}: {
  trip: Trip;
  origin?: OriginCity;
  priority?: boolean;
  liveSeats?: number;
  seatsLoading?: boolean;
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

  const staticSeats = origin
    ? (next?.origin.seatsAvailable ?? 0)
    : openOrigins.reduce((sum, o) => sum + o.seatsAvailable, 0);

  const baseHref = tripPath(trip);
  const href = hrefQuery ? `${baseHref}?${hrefQuery}` : baseHref;

  return (
    <TripEditorialCard
      slug={trip.slug}
      title={trip.name}
      href={href}
      badge={trip.type === "tour" ? "Small group tour" : "Stay-led vacation"}
      destination={dest}
      datesLine={datesLine}
      days={trip.days}
      originsLine={originsLine}
      price={price ? rupees(price) : "—"}
      seats={liveSeats !== undefined ? liveSeats : staticSeats}
      seatsLoading={seatsLoading}
      priority={priority}
    />
  );
});
