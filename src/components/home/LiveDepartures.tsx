"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";

export type DepartureRow = {
  key: string;
  tripName: string;
  href: string;
  kind: "Expedition" | "Escape";
  destNumber: string;
  destCity: string;
  dates: string;
  cities: string;
  price: string;
  /** Static seat count, shown until (or if) live data doesn't arrive. */
  seats: number;
  /** Every /api/packages slug that makes up this departure (one per origin city). */
  slugs: string[];
  provisional: boolean;
};

type LivePackage = { slug: string; seatsLeft: number; soldOut: boolean };

function seatLabel(n: number) {
  if (n <= 0) return { text: "Waitlist", tone: "text-ivory-muted" };
  if (n <= 3) return { text: `${n} seat${n === 1 ? "" : "s"} left`, tone: "text-terracotta" };
  return { text: `${n} seats open`, tone: "text-ivory" };
}

/**
 * "This season": the next departures, with seat counts read live from
 * GET /api/packages (database seats; falls back to the static file
 * server-side). Renders the static numbers first, so the ledger is never
 * empty and never jumps layout when live data lands.
 */
export function LiveDepartures({ rows }: { rows: DepartureRow[] }) {
  const [live, setLive] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    api<LivePackage[]>("/api/packages", { signal: ctrl.signal })
      .then((list) => {
        const m: Record<string, number> = {};
        list.forEach((p) => (m[p.slug] = Math.max(0, p.seatsLeft)));
        // Only treat the ledger as live if the API actually knows these departures.
        if (rows.some((r) => r.slugs.some((s) => s in m))) setLive(m);
      })
      .catch(() => {
        /* keep static figures */
      });
    return () => ctrl.abort();
  }, [rows]);

  const seatsFor = (r: DepartureRow) => {
    if (!live) return r.seats;
    const known = r.slugs.filter((s) => s in live);
    return known.length ? known.reduce((sum, s) => sum + live[s], 0) : r.seats;
  };

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-4">
        <p className="t-meta flex items-center gap-2 text-ivory-muted" aria-live="polite">
          <span className={`h-1.5 w-1.5 rounded-full ${live ? "animate-pulse bg-ok-night" : "bg-ivory/30"}`} />
          {live ? "Live seats" : "Seats"}
        </p>
        <p className="t-meta hidden text-ivory-muted sm:block">Members see new dates seven days early</p>
      </div>

      <ol className="grid border-t border-night-line">
        {rows.map((r) => {
          const s = seatLabel(seatsFor(r));
          return (
            <li key={r.key} className="border-b border-night-line">
              <Link
                href={r.href}
                className="group grid grid-cols-[3.2rem_1fr_auto] items-center gap-x-4 gap-y-1 py-5 transition-colors hover:bg-ivory/[0.03] md:grid-cols-[4rem_1.6fr_1.1fr_1fr_0.9fr_auto] md:gap-6 md:px-2"
              >
                <span className="t-meta row-span-2 text-champagne md:row-span-1">{r.destNumber}</span>
                <span className="grid gap-1">
                  <span className="font-[family-name:var(--font-display)] text-[1.35rem] font-extralight leading-tight text-ivory md:text-[1.5rem]">
                    {r.tripName}
                  </span>
                  <span className="t-meta text-ivory-muted">
                    {r.kind} · {r.destCity}
                    {r.provisional && <span className="ml-2 text-ivory/40">· Provisional</span>}
                  </span>
                </span>
                <span className="col-start-2 text-[0.875rem] text-ivory/80 md:col-start-auto md:text-[0.9375rem]">
                  <span className="tnum">{r.dates}</span>
                  <span className="block text-[0.8125rem] text-ivory-muted">{r.cities}</span>
                </span>
                <span className="tnum hidden text-[0.9375rem] text-ivory/80 md:block">
                  <span className="t-meta block text-ivory-muted">From</span>
                  {r.price}
                </span>
                <span className={`col-start-2 text-[0.875rem] md:col-start-auto md:text-[0.9375rem] ${s.tone}`}>{s.text}</span>
                <span className="col-start-3 row-span-2 row-start-1 grid h-10 w-10 place-items-center border border-ivory/20 text-ivory transition-colors duration-300 group-hover:border-champagne group-hover:bg-champagne group-hover:text-ink md:col-start-auto md:row-span-1 md:row-start-auto">
                  <Icon name="arrow" size={16} />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
