"use client";

import React from "react";
import Link from "next/link";
import { useLivePackages } from "@/lib/use-live-packages";
import { TripEditorialCard } from "@/components/trip/TripCard";
import { Icon } from "@/components/ui/Icon";
import type { Destination } from "@/data/types";

export interface UpcomingTripCardData {
  key: string;
  slug: string;
  tripName: string;
  href: string;
  kind: "Tour" | "Vacation";
  days: number;
  destNumber: string;
  destCity: string;
  destination: Destination;
  dates: string;
  cities: string;
  price: string;
  seats: number;
  slugs: string[];
  provisional: boolean;
}

export function UpcomingTripsRail({ trips }: { trips: UpcomingTripCardData[] }) {
  const { liveBySlug, loading, error, retry } = useLivePackages(450);

  const live = React.useMemo(() => {
    if (!liveBySlug) return null;
    const m: Record<string, number> = {};
    Object.values(liveBySlug).forEach((p) => (m[p.slug] = p.seatsLeft));
    return trips.some((r) => r.slugs.some((s) => s in m)) ? m : null;
  }, [liveBySlug, trips]);

  const seatsFor = (r: UpcomingTripCardData) => {
    if (!live) return r.seats;
    const known = r.slugs.filter((s) => s in live);
    return known.length ? known.reduce((sum, s) => sum + live[s], 0) : r.seats;
  };

  return (
    <section
      className="surface-paper relative z-10 isolate pt-14 pb-16 sm:pt-28 sm:pb-20 lg:pt-32 lg:pb-24 border-b border-paper-line"
      aria-labelledby="trips-rail-h"
    >
      <div className="wrap grid gap-8 lg:gap-10">
        {/* Header bar */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="grid gap-2">
            <h2 id="trips-rail-h" className="t-display-m max-w-3xl leading-[1.08] text-2xl sm:text-3xl lg:text-4xl text-ink">
              Upcoming trips, <em className="italic text-crimson">and seats left.</em>
            </h2>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-ink-muted">
              Fixed dates, small groups. Seat counts update live from the booking system.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {error ? (
              <button
                type="button"
                onClick={retry}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-crimson/30 bg-paper-0 px-3.5 text-xs font-medium text-crimson hover:bg-crimson/5 cursor-pointer"
              >
                <span>Live seats offline · Retry</span>
              </button>
            ) : null}
            <Link href="/tours/" className="btn btn-ghost-paper text-xs">
              All tours
            </Link>
            <Link href="/vacations/" className="btn btn-ghost-paper text-xs">
              All vacations
            </Link>
          </div>
        </div>

        {/* Manual Swipe on Mobile / Clean 4-Card Grid on Desktop */}
        <ul className="no-scrollbar flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-3 md:scroll-px-8 lg:scroll-px-0 pt-1 pb-4 -mx-3 px-3 md:-mx-8 md:px-8 lg:mx-0 lg:px-0 lg:py-0 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible">
          {trips.map((t) => (
            <li
              key={t.key}
              className="snap-start shrink-0 w-[82vw] sm:w-[320px] lg:w-auto"
            >
              <TripEditorialCard
                slug={t.slug}
                title={t.tripName}
                href={t.href}
                badge={t.kind === "Tour" ? "Small group tour" : "Stay-led vacation"}
                destination={t.destination}
                datesLine={t.dates}
                days={t.days}
                originsLine={t.cities}
                price={t.price}
                seats={seatsFor(t)}
                seatsLoading={loading}
                sizes="(min-width:1024px) 24vw, 82vw"
              />
            </li>
          ))}
        </ul>

        {/* Quiet Action CTA to see more */}
        <div className="flex justify-center pt-1">
          <Link
            href="/tours/"
            className="link-arrow text-crimson"
          >
            See all upcoming departures <Icon name="arrow" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
