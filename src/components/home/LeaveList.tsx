"use client";

import Link from "next/link";
import { useOrigin } from "@/components/origin/OriginContext";
import { TripPhoto } from "@/components/trip/TripPhoto";
import { originName } from "@/data/origins";
import type { LeaveTrip, LeaveTripsByCity } from "@/data/leave-trips";
import { rupees } from "@/lib/format";
import { dateSpan } from "@/lib/leave";

/** Tapped, the photo, name and price of a row travel into the trip's own page. */
function Row({ trip }: { trip: LeaveTrip }) {
  return (
    <li className="settle">
      <Link
        href={trip.href}
        className="group -mx-3 flex items-center gap-4 rounded-[24px] p-3 transition-[background-color,transform] hover:bg-paper-50 active:scale-[0.985] active:bg-paper-50 lg:gap-6"
      >
        <span data-move={`photo:${trip.slug}`} className="relative block h-[76px] w-[76px] flex-none overflow-hidden rounded-[20px] bg-paper-100 lg:h-[104px] lg:w-[132px] lg:rounded-[24px]">
          {trip.photo ? <TripPhoto photo={{ src: trip.photo, alt: "" }} sizes="(min-width: 1024px) 160px, 120px" /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span data-move={`name:${trip.slug}`} className="min-w-0 truncate text-lg font-bold leading-snug tracking-[-0.02em] text-ink lg:text-[1.375rem]">{trip.place}</span>
            <span data-move={`price:${trip.slug}`} className="tnum flex-none text-[1.0625rem] font-bold tracking-[-0.01em] text-ink lg:text-xl">{rupees(trip.price)}</span>
          </span>
          <span className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[0.9375rem] leading-snug text-ink-muted">
            <span className="whitespace-nowrap">{dateSpan(trip.start, trip.end, false)}</span>
            <span className="whitespace-nowrap font-semibold text-crimson">{trip.leave === 0 ? "No leave" : `${trip.leave} ${trip.leave === 1 ? "day" : "days"} of leave`}</span>
          </span>
          <span className="block truncate text-[0.9375rem] leading-snug text-ink-muted">
            {trip.leavesOn ? `You leave ${trip.leavesOn}` : trip.ownWay ? "Make your own way there" : trip.tagline}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Every other trip from the visitor's city, in order of how much leave it takes. */
export function LeaveList({ byCity }: { byCity: LeaveTripsByCity }) {
  const { origin } = useOrigin();
  const trips = byCity[origin].slice(1);
  if (trips.length === 0) return null;

  return (
    <section aria-labelledby="leave-h" className="pb-16 pt-8 text-ink lg:pb-24 lg:pt-14">
      <div className="wrap px-5 md:px-8 xl:px-14">
        <h2 id="leave-h" className="h-section">
          More from {originName(origin)}, <span className="block sm:inline">by days of leave</span>
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-y-1 lg:mt-6 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-3">
          {trips.map((t) => (
            <Row key={t.slug} trip={t} />
          ))}
        </ul>
        <p className="mt-5 max-w-[68ch] text-sm leading-relaxed text-ink-muted lg:mt-8">
          Prices are per person. Leave is counted Monday to Friday, national holidays off, with the day before added when you set off before 6 pm.
          {trips.some((t) => t.ownWay) ? " Vacations start at the stay, so you make your own way there." : ""}
        </p>
      </div>
    </section>
  );
}
