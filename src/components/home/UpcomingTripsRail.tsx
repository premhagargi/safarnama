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
      badge: "border-slate-500/40 bg-night-900/80 text-ivory-muted",
      dot: "bg-slate-400",
    };
  }
  if (n <= 3) {
    return {
      text: `${n} seat${n === 1 ? "" : "s"} left`,
      badge: "border-amber-400/50 bg-amber-950/80 text-amber-300 font-semibold",
      dot: "bg-amber-400 animate-pulse",
    };
  }
  return {
    text: `${n} seats open`,
    badge: "border-emerald-400/40 bg-emerald-950/80 text-emerald-300 font-semibold",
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
    <section className="surface-night relative isolate overflow-hidden" aria-labelledby="trips-rail-h">
      <PinnedRail
        total={trips.length}
        className="relative flex min-h-[100svh] flex-col justify-center gap-6 overflow-hidden py-16 sm:py-20 lg:h-[100svh] lg:gap-8 lg:py-12"
      >
        {/* Header bar */}
        <div className="wrap flex flex-wrap items-end justify-between gap-6 pt-2">
          <div className="grid gap-3">
            <p className="t-meta flex items-center gap-2 text-champagne">
              <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-ok-night animate-pulse" : "bg-champagne"}`} />
              Upcoming Expeditions · Live Seat Indicator
            </p>
            <h2 id="trips-rail-h" className="t-display-l max-w-3xl leading-[1.06]">
              Upcoming trips, <em className="italic text-champagne">and seats left.</em>
            </h2>
            <p className="max-w-2xl text-[0.975rem] leading-relaxed text-ivory-muted">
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
            <div className="hidden w-56 gap-3 lg:grid">
              <p className="t-meta flex justify-between text-ivory-muted">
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
        <div className="no-scrollbar max-lg:snap-x max-lg:snap-mandatory max-lg:overflow-x-auto">
          <ul data-rail-track className="flex gap-5 px-5 will-change-transform md:px-8 lg:gap-8 lg:px-14">
            {trips.map((t) => {
              const seatInfo = seatLabel(seatsFor(t));
              return (
                <li key={t.key} data-rail-panel className="rail-panel max-lg:snap-start min-w-[300px] sm:min-w-[340px] lg:min-w-[420px]">
                  <Link href={t.href} className="group block focus:outline-none">
                    {/* Visual Photo Card */}
                    <div className="photo-zoom frame relative aspect-[3/4] overflow-hidden rounded-2xl border border-night-line bg-night-900 shadow-xl transition-all duration-500 group-hover:border-champagne/40">
                      <div data-rail-parallax data-speed="0.1" className="absolute inset-y-0 -inset-x-[18%]">
                        <Scene
                          destination={t.destination}
                          orientation="portrait"
                          sizes="(min-width:1024px) 32vw, 80vw"
                          decorative
                          className="absolute inset-0"
                        />
                      </div>

                      {/* Scrim overlay for legibility */}
                      <div className="scrim-bottom absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/40 to-transparent" />

                      {/* Top Badges */}
                      <div className="absolute inset-x-5 top-5 z-10 flex items-center justify-between gap-3">
                        <span className="t-meta rounded-full bg-night-900/80 border border-white/10 px-3 py-1 text-ivory backdrop-blur-md">
                          Nº <span className="text-[1.125rem] text-champagne font-mono font-bold">{t.destNumber}</span> · {t.destCity}
                        </span>

                        {/* Live Seat Status Pill */}
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.6875rem] font-mono uppercase tracking-wider backdrop-blur-md ${seatInfo.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${seatInfo.dot}`} />
                          {seatInfo.text}
                        </span>
                      </div>

                      {/* Bottom Content Area */}
                      <div className="absolute inset-x-5 bottom-5 z-10 space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-champagne/20 border border-champagne/30 px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-wider text-champagne">
                            {t.kind}
                          </span>
                          <span className="text-[0.75rem] text-ivory-muted font-mono">
                            {t.dates}
                          </span>
                        </div>

                        <div className="flex items-end justify-between gap-4">
                          <div className="space-y-1">
                            <h3 className="font-[family-name:var(--font-display)] text-[clamp(1.6rem,2.2vw,2.2rem)] font-extralight leading-[1.1] text-ivory group-hover:text-champagne transition-colors">
                              {t.tripName}
                            </h3>
                            <p className="text-[0.8125rem] text-ivory-muted line-clamp-1">
                              {t.cities}
                            </p>
                          </div>

                          <span className="grid h-11 w-11 flex-none place-items-center rounded-xl border border-ivory/30 text-ivory transition-all duration-300 group-hover:border-champagne group-hover:bg-champagne group-hover:text-night-950 shadow-md">
                            <Icon name="arrow" size={18} />
                          </span>
                        </div>

                        {/* Price footer */}
                        <div className="border-t border-white/10 pt-2 flex items-center justify-between text-xs">
                          <span className="text-ivory-muted">Starting from</span>
                          <span className="font-mono font-bold text-champagne text-sm">{t.price}</span>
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
