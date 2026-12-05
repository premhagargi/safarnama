"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client-api";
import { Scene } from "@/components/art/Scene";
import { Icon } from "@/components/ui/Icon";
import type { Destination } from "@/data/types";

export interface UpcomingTripCardData {
  key: string;
  tripName: string;
  href: string;
  kind: "Tour" | "Vacation";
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

type LivePackage = { slug: string; seatsLeft: number; soldOut: boolean };

function seatLabel(n: number) {
  if (n <= 0) {
    return {
      text: "Waitlist",
      badge: "border-paper-line bg-paper-0/95 text-ink-muted",
      dot: "bg-ink-muted",
    };
  }
  if (n <= 3) {
    return {
      text: `${n} seat${n === 1 ? "" : "s"} left`,
      badge: "border-amber-300 bg-paper-0/95 text-warn-paper font-semibold",
      dot: "bg-amber-500 animate-pulse",
    };
  }
  return {
    text: `${n} seats open`,
    badge: "border-emerald-200 bg-paper-0/95 text-ok-paper font-semibold",
    dot: "bg-ok-paper",
  };
}

export function UpcomingTripsRail({ trips }: { trips: UpcomingTripCardData[] }) {
  const [live, setLive] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    api<LivePackage[]>("/api/packages", { signal: ctrl.signal })
      .then((list) => {
        const m: Record<string, number> = {};
        list.forEach((p) => (m[p.slug] = Math.max(0, p.seatsLeft)));
        if (trips.some((r) => r.slugs.some((s) => s in m))) {
          setLive(m);
        }
      })
      .catch(() => {
        /* keep static numbers */
      });
    return () => ctrl.abort();
  }, [trips]);

  const seatsFor = (r: UpcomingTripCardData) => {
    if (!live) return r.seats;
    const known = r.slugs.filter((s) => s in live);
    return known.length ? known.reduce((sum, s) => sum + live[s], 0) : r.seats;
  };

  return (
    <section
      className="surface-paper relative isolate py-16 sm:py-20 lg:py-24 border-b border-paper-line"
      aria-labelledby="trips-rail-h"
    >
      <div className="wrap grid gap-8 lg:gap-10">
        {/* Header bar */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="grid gap-2">
            <p className="t-meta flex items-center gap-2 text-crimson text-xs">
              <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-ok-paper animate-pulse" : "bg-crimson"}`} />
              Upcoming Expeditions · Live Seat Indicator
            </p>
            <h2 id="trips-rail-h" className="t-display-m max-w-3xl leading-[1.08] text-2xl sm:text-3xl lg:text-4xl text-ink">
              Upcoming trips, <em className="italic text-crimson">and seats left.</em>
            </h2>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-ink-muted">
              Fixed dates, small groups. Seat counts update live from the booking system.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/tours/" className="btn btn-ghost-paper text-xs">
              All tours
            </Link>
            <Link href="/vacations/" className="btn btn-ghost-paper text-xs">
              All vacations
            </Link>
          </div>
        </div>

        {/* Manual Swipe on Mobile / Clean 4-Card Grid on Desktop (No scroll-jacking) */}
        <ul className="no-scrollbar flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-5 px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0 lg:pb-0 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible">
          {trips.map((t) => {
            const seatInfo = seatLabel(seatsFor(t));
            return (
              <li
                key={t.key}
                className="snap-start shrink-0 w-[80vw] sm:w-[320px] lg:w-auto"
              >
                <Link
                  href={t.href}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-paper-line bg-paper-0 shadow-xs transition-all duration-300 hover:border-ink/40 hover:shadow-md focus:outline-none"
                >
                  {/* Unobstructed Photo Stage */}
                  <div className="photo-zoom relative aspect-[4/3] w-full overflow-hidden bg-paper-100">
                    <Scene
                      destination={t.destination}
                      orientation="landscape"
                      sizes="(min-width:1024px) 24vw, 80vw"
                      decorative
                      className="absolute inset-0"
                    />

                    {/* Top Badges */}
                    <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-paper-0/95 px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-ink shadow-xs backdrop-blur-xs">
                        {t.destCity}
                      </span>

                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-mono uppercase tracking-wider shadow-xs backdrop-blur-xs ${seatInfo.badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${seatInfo.dot}`} />
                        {seatInfo.text}
                      </span>
                    </div>
                  </div>

                  {/* Clean Light Metadata Body */}
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[0.6875rem]">
                        <span className="rounded bg-crimson/10 px-2 py-0.5 font-bold uppercase tracking-wider text-crimson">
                          {t.kind}
                        </span>
                        <span className="text-ink-muted font-mono">
                          {t.dates}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3 pt-0.5">
                        <div className="space-y-0.5 min-w-0">
                          <h3 className="font-[family-name:var(--font-display)] text-lg font-medium leading-snug text-ink group-hover:text-crimson transition-colors truncate">
                            {t.tripName}
                          </h3>
                          <p className="text-xs text-ink-muted truncate">
                            {t.cities}
                          </p>
                        </div>

                        <span className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-paper-line text-ink transition-all duration-300 group-hover:border-crimson group-hover:bg-crimson group-hover:text-ivory">
                          <Icon name="arrow" size={14} />
                        </span>
                      </div>
                    </div>

                    {/* Price footer */}
                    <div className="border-t border-paper-line pt-2.5 flex items-center justify-between text-xs">
                      <span className="text-ink-muted text-[0.6875rem]">From, per person</span>
                      <span className="font-mono font-bold text-ink text-xs sm:text-sm">{t.price}</span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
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
