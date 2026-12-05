import { memo } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Icon } from "@/components/ui/Icon";
import { getDestination } from "@/data/destinations";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { originName } from "@/data/origins";
import { dateRange, rupees, two } from "@/lib/format";

/**
 * Unified Trip card matching the Home Upcoming Trips section:
 * - Thin 8px white frame (18px outer / 10px concentric inner radius)
 * - Unobstructed photograph (zero text/badges on image)
 * - Structured white metadata body below (Type + Duration, Title + Subtitle + Arrow, Price footer)
 * - Direct full-card <Link> navigation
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
  const metaLine = next
    ? `${dateRange(next.departure.start, next.departure.end)} · ${
        ownWay
          ? "Own way"
          : origin
          ? `From ${originName(origin)}`
          : `${next.origin.seatsAvailable} seats left`
      }`
    : trip.subline;

  return (
    <article className="h-full">
      <Link
        href={tripPath(trip)}
        className="oxd-card oxd-card--interactive photo-zoom group flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-4"
      >
        {/* Unobstructed Rounded Photo Stage — zero text on photo */}
        <div className="oxd-card__media aspect-[4/3] w-full">
          <Scene
            destination={dest}
            orientation="landscape"
            priority={priority}
            sizes="(min-width:1280px) 30vw, (min-width:640px) 46vw, 94vw"
            decorative
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>

        {/* Clean Light Metadata Body below image */}
        <div className="flex flex-1 flex-col justify-between gap-3 px-2 pb-1.5 pt-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[0.6875rem]">
              <span className="rounded-full bg-crimson/10 px-2.5 py-0.5 font-bold uppercase tracking-wider text-crimson">
                {trip.type === "tour" ? "Tour" : "Vacation"}
              </span>
              <span className="font-mono text-ink-muted tnum">
                {two(trip.days)}D / {two(trip.nights)}N
              </span>
            </div>

            <div className="flex items-start justify-between gap-3 pt-0.5">
              <div className="min-w-0 space-y-0.5">
                <h3 className="font-[family-name:var(--font-display)] text-lg font-medium leading-snug text-ink transition-colors group-hover:text-crimson truncate">
                  {trip.name}
                </h3>
                <p className="truncate text-xs text-ink-muted">{metaLine}</p>
              </div>

              <span
                aria-hidden="true"
                className="grid h-8 w-8 flex-none place-items-center rounded-full border border-paper-line text-ink transition-all duration-300 group-hover:border-crimson group-hover:bg-crimson group-hover:text-ivory"
              >
                <Icon name="arrow" size={14} />
              </span>
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2 border-t border-paper-line pt-3">
            <span className="text-[0.75rem] font-medium text-ink-muted">From, per person</span>
            <span className="font-[family-name:var(--font-mono)] text-lg sm:text-[1.2rem] font-bold tracking-tight text-ink tnum">
              {price ? rupees(price) : "—"}
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
});
