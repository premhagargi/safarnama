import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Placeholder } from "@/components/ui/primitives";
import { getDestination } from "@/data/destinations";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { originName } from "@/data/origins";
import { dateRange, rupees, two } from "@/lib/format";

/**
 * Trip card for rails and grids. Shows only public facts (plan §4):
 * destination number, type, name, length, next date for the chosen origin,
 * seats available, price from.
 */
export function TripCard({ trip, origin, priority = false }: { trip: Trip; origin?: OriginCity; priority?: boolean }) {
  const dest = getDestination(trip.destination);
  const next = nextDeparture(trip, origin);
  const price = priceFrom(trip, origin);
  const ownWay = isOwnWay(trip);

  return (
    <article className="photo-zoom group relative flex h-full flex-col bg-paper-0">
      <div className="frame relative aspect-[4/5] overflow-hidden">
        <Scene destination={dest} orientation="portrait" video priority={priority} sizes="(min-width:1280px) 28vw, (min-width:640px) 46vw, 92vw" decorative className="absolute inset-0" />
        <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-5 text-ivory">
          <span className="t-meta text-ivory/80">{trip.type === "tour" ? "Tour" : "Vacation"}</span>
          <span className="t-meta text-right text-champagne">
            Destination
            <br />
            <span className="text-[1.25rem] tracking-normal">{dest.number}</span>
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 bg-[linear-gradient(transparent,rgb(11_10_8/0.85))] p-5 pt-16 text-ivory">
          <p className="t-meta text-ivory/75">
            {two(trip.days)} days · {two(trip.nights)} nights · {dest.region}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 border border-t-0 border-paper-line p-5">
        <div className="grid gap-1.5">
          <h3 className="t-heading-m">
            <Link href={tripPath(trip)} className="after:absolute after:inset-0 after:z-20 focus-visible:outline-none">
              {trip.name}
            </Link>
          </h3>
          <p className="text-[0.9375rem] leading-snug text-ink-muted">{trip.subline}</p>
        </div>

        {/* EaseOTrip-style Key Inclusions Badge Strip */}
        <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem] font-medium text-ink-muted">
          <span className="inline-flex items-center gap-1 rounded bg-paper-50 px-2 py-0.5 border border-paper-line/70">
            🏨 {trip.stay.type.split("·")[0].trim()}
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-paper-50 px-2 py-0.5 border border-paper-line/70">
            🍽️ Meals
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-paper-50 px-2 py-0.5 border border-paper-line/70">
            👥 {trip.groupSize}
          </span>
        </div>

        <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-paper-line pt-4">
          <div>
            <dt className="t-meta text-ink-muted">{ownWay ? "Next dates" : origin ? `Next from ${originName(origin)}` : "Next departure"}</dt>
            <dd className="tnum mt-1 text-[0.9375rem] font-semibold">
              {next ? dateRange(next.departure.start, next.departure.end) : "Get first word"}
            </dd>
            {next ? (
              <dd className="tnum mt-0.5 text-[0.8125rem] text-ink-muted">
                {next.origin.seatsAvailable} seats available
              </dd>
            ) : (
              <dd className="mt-0.5 text-[0.8125rem] text-ink-muted">No date from here yet</dd>
            )}
          </div>
          <div className="text-right">
            <dt className="t-meta text-ink-muted">From</dt>
            <dd className="tnum mt-1 text-[1.125rem] font-semibold">{price ? rupees(price) : "—"}</dd>
            <dd className="mt-1 flex justify-end">
              <Placeholder show={trip.provisional} />
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
