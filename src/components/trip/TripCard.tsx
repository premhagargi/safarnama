import { memo } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import { nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { dateRange, rupees, two } from "@/lib/format";

/**
 * Framed listing card:
 * - Thin 8px white frame (18px outer radius -> concentric 10px inner media radius)
 * - Clean full-bleed photography with bottom legibility gradient
 * - Bottom-left title + subtitle and bottom-right frosted glass price pill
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

  return (
    <article className="oxd-card oxd-card--interactive photo-zoom group relative flex h-full flex-col has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-crimson">
      <div className="oxd-card__media aspect-[5/4] w-full">
        <Scene
          destination={dest}
          orientation="landscape"
          priority={priority}
          sizes="(min-width:1280px) 30vw, (min-width:640px) 46vw, 94vw"
          decorative
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Smooth bottom contrast scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/5"
        />

        {/* Bottom overlay: title + meta on left, frosted price pill on right */}
        <div className="absolute inset-x-3.5 bottom-3.5 z-10 flex items-end justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h3 className="text-[1.02rem] sm:text-[1.1rem] font-semibold leading-snug tracking-[-0.01em] text-white line-clamp-2 drop-shadow-xs">
              <Link
                href={tripPath(trip)}
                className="after:absolute after:inset-0 after:z-20 focus-visible:outline-none"
              >
                {trip.name}
              </Link>
            </h3>
            <p className="mt-0.5 truncate text-[0.78rem] sm:text-[0.8125rem] font-medium text-white/80">
              {two(trip.days)}D / {two(trip.nights)}N
              {next ? ` · ${dateRange(next.departure.start, next.departure.end)}` : ` · ${dest.city}`}
            </p>
          </div>

          <span className="oxd-glass-pill shrink-0 px-3 py-1.5 text-[0.8125rem] sm:text-[0.875rem] font-semibold tracking-tight tnum whitespace-nowrap">
            {price ? `From ${rupees(price)}` : "On request"}
          </span>
        </div>
      </div>
    </article>
  );
});
