"use client";

import Link from "next/link";
import { useState } from "react";
import { useOrigin } from "@/components/origin/OriginContext";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { originName } from "@/data/origins";
import type { LeaveTrip, LeaveTripsByCity } from "@/data/leave-trips";
import { rupees } from "@/lib/format";
import { dateSpan } from "@/lib/leave";

const FIRST = 6;

function Row({ trip }: { trip: LeaveTrip }) {
  return (
    <li className="border-b border-paper-line/70">
      <Link
        href={trip.href}
        className="group -mx-3 flex min-h-[86px] items-center gap-3.5 rounded-2xl px-3 py-3 transition-colors hover:bg-paper-50 lg:min-h-[104px] lg:gap-6"
      >
        <span className="w-10 flex-none text-center text-crimson lg:w-14">
          <span className="tnum block text-[1.75rem] font-bold leading-none tracking-[-0.04em] lg:text-[2.375rem]">{trip.leave}</span>
          <span className="block text-xs font-medium leading-tight lg:text-sm">{trip.leave === 1 ? "day" : "days"}</span>
          <span className="sr-only"> of leave: </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] text-ink lg:text-xl">
            {trip.place}
            {trip.tagline ? <span className="hidden font-normal text-ink-muted lg:inline">, {trip.tagline}</span> : null}
          </span>
          <span className="block text-sm leading-snug text-ink-muted lg:text-[0.9375rem]">
            {dateSpan(trip.start, trip.end)}
            {trip.leavesOn ? <span className="block">You leave {trip.leavesOn}</span> : null}
          </span>
        </span>
        <span className="flex-none text-right">
          <span className="tnum block text-[1.0625rem] font-semibold leading-snug text-ink lg:text-xl">{rupees(trip.price)}</span>
          <span className="block text-sm leading-snug text-ink-muted lg:text-[0.9375rem]">{trip.type === "tour" ? "Hosted tour" : "Vacation"}</span>
        </span>
      </Link>
    </li>
  );
}

/** Every other trip from the visitor's city, in order of how much leave it takes. */
export function LeaveList({ byCity }: { byCity: LeaveTripsByCity }) {
  const { origin } = useOrigin();
  const [all, setAll] = useState(false);
  const trips = byCity[origin].slice(1);
  if (trips.length === 0) return null;

  const shown = all ? trips : trips.slice(0, FIRST);
  const more = trips.length - FIRST;
  const hasVacation = shown.some((t) => t.ownWay);

  return (
    <section aria-labelledby="leave-h" className="relative -mt-px bg-paper-0 pb-16 pt-9 text-ink lg:pb-24 lg:pt-20">
      <div className="wrap px-5 md:px-8 xl:px-14">
        <h2 id="leave-h" className="h-section">
          More from {originName(origin)}, <span className="block sm:inline">by days of leave</span>
        </h2>
        <ul className="mt-3 lg:mt-6 lg:grid lg:grid-cols-2 lg:gap-x-16">
          {shown.map((t) => (
            <Row key={t.slug} trip={t} />
          ))}
        </ul>
        <div className="mt-5 flex flex-col items-start gap-4 lg:mt-7 lg:flex-row lg:items-center lg:justify-between">
          {more > 0 ? (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll((v) => !v)}
              className="order-2 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-paper-100 pl-6 pr-5 text-base font-semibold text-ink transition-colors hover:bg-paper-line/70 lg:order-1"
            >
              {all ? "Show fewer" : `Show ${more} more`}
              <HouseIcon name="chevronDown" size={18} className={`transition-transform duration-base ease-emphasis ${all ? "rotate-180" : ""}`} />
            </button>
          ) : null}
          <p className="order-1 max-w-[62ch] text-sm leading-relaxed text-ink-muted lg:order-2 lg:text-right">
            Prices are per person. Leave is counted Monday to Friday, national holidays off, with the day before added when you set off before 6 pm.
            {hasVacation ? " Vacations start at the stay, so you make your own way there." : ""}
          </p>
        </div>
      </div>
    </section>
  );
}
