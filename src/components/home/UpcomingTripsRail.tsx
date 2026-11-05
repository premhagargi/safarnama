"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client-api";
import { Scene } from "@/components/art/Scene";
import { PinnedRail } from "@/components/scroll/PinnedRail";
import { Icon } from "@/components/ui/Icon";
import { two } from "@/lib/format";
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
      badge: "border-slate-600/50 bg-slate-900/90 text-slate-300",
      dot: "bg-slate-400",
    };
  }
  if (n <= 3) {
    return {
      text: `${n} seat${n === 1 ? "" : "s"} left`,
      badge: "border-amber-400/60 bg-amber-950/90 text-amber-300 font-semibold",
      dot: "bg-amber-400 animate-pulse",
    };
  }
  return {
    text: `${n} seats open`,
    badge: "border-emerald-400/50 bg-emerald-950/90 text-emerald-300 font-semibold",
    dot: "bg-emerald-400",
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
    <section className="surface-night relative isolate py-16 sm:py-20 lg:py-24 border-b border-night-line" aria-labelledby="trips-rail-h">
      <PinnedRail
        total={trips.length}
        className="relative flex flex-col justify-center gap-6 lg:gap-8"
      >
        {/* Header bar */}
        <div className="wrap flex flex-wrap items-end justify-between gap-6 pb-2">
          <div className="grid gap-2">
            <p className="t-meta flex items-center gap-2 text-champagne text-xs">
              <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-ok-night animate-pulse" : "bg-champagne"}`} />
              Upcoming Expeditions · Live Seat Indicator
            </p>
            <h2 id="trips-rail-h" className="t-display-m max-w-3xl leading-[1.08] text-2xl sm:text-3xl lg:text-4xl">
              Upcoming trips, <em className="italic text-champagne">and seats left.</em>
            </h2>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-ivory-muted">
              Fixed dates, small groups. Seat counts are live from the booking system.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex gap-2">
              <Link href="/tours/" className="btn btn-ghost-night text-xs">
                All tours
              </Link>
              <Link href="/vacations/" className="btn btn-ghost-night text-xs">
                All vacations
              </Link>
            </div>

            {/* GSAP Rail Progress Indicator */}
            <div className="hidden w-52 gap-2.5 lg:grid">
              <p className="t-meta flex justify-between text-ivory-muted text-[0.6875rem]">
                <span>
                  <span data-rail-count className="text-ivory font-mono font-bold">01</span> / {two(trips.length)}
                </span>
                <span>Scroll to browse</span>
              </p>
              <span className="block h-px w-full bg-night-line">
                <span data-rail-bar className="block h-px origin-left bg-champagne" style={{ transform: "scaleX(0)" }} />
              </span>
            </div>
          </div>
        </div>

        {/* Horizontal Card Rail */}
        <div className="no-scrollbar max-lg:snap-x max-lg:snap-mandatory max-lg:overflow-x-auto py-2">
          <ul data-rail-track className="flex gap-5 px-5 will-change-transform md:px-8 lg:gap-6 lg:px-14">
            {trips.map((t) => {
              const seatInfo = seatLabel(seatsFor(t));
              return (
                <li key={t.key} data-rail-panel className="rail-panel max-lg:snap-start min-w-[270px] sm:min-w-[300px] lg:min-w-[330px]">
                  <Link href={t.href} className="group block focus:outline-none">
                    {/* Visual Photo Card */}
                    <div className="photo-zoom frame relative aspect-[4/5] max-h-[440px] overflow-hidden rounded-2xl border border-white/10 bg-night-900 shadow-xl transition-all duration-300 group-hover:border-champagne/50">
                      <div data-rail-parallax data-speed="0.1" className="absolute inset-y-0 -inset-x-[15%]">
                        <Scene
                          destination={t.destination}
                          orientation="portrait"
                          sizes="(min-width:1024px) 25vw, 75vw"
                          decorative
                          className="absolute inset-0"
                        />
                      </div>

                      {/* Protective dark gradient overlay so photos never wash out text */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 via-55% to-black/25" />

                      {/* Top Badges: Clean Destination Name + Live Seat Status (No Mario Nº numbering pills) */}
                      <div className="absolute inset-x-4 top-4 z-10 flex items-center justify-between gap-2">
                        <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-white/90 bg-black/60 border border-white/15 rounded-full px-3 py-1 backdrop-blur-md">
                          {t.destCity}
                        </span>

                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-mono uppercase tracking-wider backdrop-blur-md ${seatInfo.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${seatInfo.dot}`} />
                          {seatInfo.text}
                        </span>
                      </div>

                      {/* Bottom Content Area: Frosted Hue Plate for 100% legibility */}
                      <div className="absolute inset-x-3.5 bottom-3.5 z-10 rounded-xl bg-black/75 p-3.5 border border-white/10 backdrop-blur-md space-y-2">
                        <div className="flex items-center justify-between text-[0.6875rem]">
                          <span className="rounded bg-champagne/20 border border-champagne/30 px-2 py-0.5 font-bold uppercase tracking-wider text-champagne">
                            {t.kind}
                          </span>
                          <span className="text-ivory/80 font-mono">
                            {t.dates}
                          </span>
                        </div>

                        <div className="flex items-end justify-between gap-3 pt-0.5">
                          <div className="space-y-0.5 min-w-0">
                            <h3 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-medium leading-snug text-white group-hover:text-champagne transition-colors truncate">
                              {t.tripName}
                            </h3>
                            <p className="text-xs text-ivory/70 truncate">
                              {t.cities}
                            </p>
                          </div>

                          <span className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-white/20 text-white transition-all duration-300 group-hover:border-champagne group-hover:bg-champagne group-hover:text-night-950 shadow-xs">
                            <Icon name="arrow" size={14} />
                          </span>
                        </div>

                        {/* Price footer */}
                        <div className="border-t border-white/10 pt-2 flex items-center justify-between text-xs">
                          <span className="text-ivory/60 text-[0.6875rem]">From, per person</span>
                          <span className="font-mono font-bold text-champagne text-xs sm:text-sm">{t.price}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </PinnedRail>
    </section>
  );
}
