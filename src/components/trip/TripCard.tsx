"use client";

import { memo, ViewTransition } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { TripRating } from "./TripRating";
import { getDestination } from "@/data/destinations";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { originName } from "@/data/origins";
import { rupees, year } from "@/lib/format";
import { dateSpan } from "@/lib/leave";

/** "Delhi", "Delhi or Mumbai", "Delhi, Mumbai or 3 more". */
function cityList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return names.join(" or ");
  return names.length === 3 ? `${names[0]}, ${names[1]} or ${names[2]}` : `${names[0]}, ${names[1]} or ${names.length - 2} more`;
}

/**
 * One trip: a big photo of the place, and under it the four things people
 * compare. The same card on home, search, the lists, places and saved trips.
 */
export const TripCard = memo(function TripCard({
  trip,
  origin,
  priority = false,
  hrefQuery,
  showType = true,
}: {
  trip: Trip;
  origin?: OriginCity;
  priority?: boolean;
  hrefQuery?: string;
  /** Off on a page that lists only one kind. */
  showType?: boolean;
}) {
  const next = nextDeparture(trip, origin);
  const price = priceFrom(trip, origin);
  const [place, ...rest] = trip.name.split(":");
  const tagline = rest.join(":").trim();
  const open = next ? next.departure.origins.filter((o) => o.status === "open" || o.status === "confirmed") : [];
  const from = isOwnWay(trip)
    ? "Make your own way there"
    : origin
      ? `From ${originName(origin)}`
      : open.length
        ? `From ${cityList(open.map((o) => originName(o.city)))}`
        : "";
  const thisYear = new Date().getFullYear();
  const dates = next
    ? `${dateSpan(next.departure.start, next.departure.end)}${Number(year(next.departure.start)) > thisYear + 1 ? ` ${year(next.departure.start)}` : ""}`
    : "New dates being fixed";
  const base = tripPath(trip);

  return (
    <article className="photo-zoom group relative">
      {/* On a tap, this photo grows into the one at the top of the trip's page. */}
      <ViewTransition name={`trip-photo-${trip.slug}`} share={{ "open-trip": "trip-photo", default: "none" }} default="none">
      <div className="relative aspect-[4/3.3] w-full overflow-hidden rounded-[28px] bg-paper-100">
        <Scene
          destination={getDestination(trip.destination)}
          orientation="landscape"
          priority={priority}
          sizes="(min-width:1280px) 30vw, (min-width:640px) 46vw, 94vw"
          decorative
          className="absolute inset-0 h-full w-full"
        />
        {showType ? (
          <span className="absolute left-3.5 top-3.5 rounded-full bg-paper-0 px-3.5 py-1.5 text-sm font-semibold text-ink">
            {trip.type === "tour" ? "Hosted tour" : "Vacation"}
          </span>
        ) : null}
      </div>
      </ViewTransition>
      <div className="grid gap-0.5 px-1 pt-4">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="min-w-0 truncate text-xl font-bold leading-snug tracking-[-0.02em] text-ink">
            {/* The link covers the whole card, photo included. */}
            <Link
              href={hrefQuery ? `${base}?${hrefQuery}` : base}
              transitionTypes={["open-trip"]}
              className="after:absolute after:inset-0 after:z-10 after:rounded-[28px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink"
            >
              {place.trim()}
              {tagline ? <span className="sr-only">, {tagline}</span> : null}
            </Link>
          </h3>
          <TripRating tripSlug={trip.slug} />
        </div>
        {tagline ? <p aria-hidden className="truncate text-base leading-snug text-ink-soft">{tagline}</p> : null}
        <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink-muted">
          {trip.days} days, {dates}
          {from ? <span className="block truncate">{from}</span> : null}
        </p>
        <p className="mt-2 text-[0.9375rem] text-ink-muted">
          {price ? (
            <>
              <span className="tnum text-lg font-bold tracking-[-0.01em] text-ink">{rupees(price)}</span> per person
            </>
          ) : (
            "Price with the next dates"
          )}
        </p>
      </div>
    </article>
  );
});
