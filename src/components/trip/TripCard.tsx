import { memo } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Placeholder } from "@/components/ui/primitives";
import { getDestination } from "@/data/destinations";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { originName } from "@/data/origins";
import { dateRange, rupees, two } from "@/lib/format";

/**
 * Airbnb-inspired Trip card with concentric geometry:
 * - 16px (rounded-2xl) photo container with 12px-inset 8px (rounded-lg) badge
 * - Unobstructed photography (no text overlays)
 * - Clean 4-line metadata below
 */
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

  return (
    <article className="photo-zoom group relative flex h-full flex-col">
      {/* Outer 16px (rounded-2xl) photo frame */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-paper-100">
        <Scene
          destination={dest}
          orientation="landscape"
          priority={priority}
          sizes="(min-width:1280px) 30vw, (min-width:640px) 46vw, 94vw"
          decorative
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Concentric inner badge: 12px inset, 8px (rounded-lg) radius */}
        <span className="absolute left-3 top-3 z-10 inline-flex items-center rounded-lg bg-paper-0/95 px-2.5 py-1 t-meta text-ink shadow-xs backdrop-blur-xs">
          {trip.type === "tour" ? "Tour" : "Vacation"} · {dest.number}
        </span>
      </div>

      {/* Clean 4-line metadata below image */}
      <div className="mt-3 flex flex-1 flex-col gap-0.5">
        {/* Line 1: Destination + Duration */}
        <div className="flex items-baseline justify-between gap-2">
          <p className="t-body-sm font-semibold text-ink truncate">
            {dest.city}, {dest.region}
          </p>
          <span className="t-meta shrink-0 text-ink-muted tnum">
            {two(trip.days)}D / {two(trip.nights)}N
          </span>
        </div>

        {/* Line 2: Trip Name */}
        <h3 className="t-title text-ink truncate">
          <Link
            href={tripPath(trip)}
            className="after:absolute after:inset-0 after:z-20 focus-visible:outline-none"
          >
            {trip.name}
          </Link>
        </h3>

        {/* Line 3: Subline & Next Departure */}
        <p className="t-body-sm text-ink-muted truncate">{trip.subline}</p>
        <p className="t-body-sm text-ink-muted truncate">
          {next
            ? `${dateRange(next.departure.start, next.departure.end)} · ${
                ownWay
                  ? "Own way"
                  : origin
                  ? `From ${originName(origin)}`
                  : `${next.origin.seatsAvailable} seats left`
              }`
            : "Seasonal departures"}
        </p>

        {/* Line 4: Price */}
        <div className="mt-1.5 flex items-center gap-2">
          <p className="t-body-sm text-ink tnum">
            <span className="font-semibold underline underline-offset-2">
              {price ? rupees(price) : "—"}
            </span>{" "}
            <span className="text-ink-muted">per person</span>
          </p>
          <Placeholder show={trip.provisional} />
        </div>
      </div>
    </article>
  );
});
