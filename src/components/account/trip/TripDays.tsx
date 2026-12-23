"use client";

import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import type { ItineraryDay, ItineraryRow } from "@/data/types";
import { clock12, shortDay } from "@/lib/trip-stage";

const DOT: Record<ItineraryRow["kind"], string> = {
  experience: "bg-crimson",
  meal: "bg-[#f3b94a]",
  free: "bg-[#7fb08e]",
  logistics: "bg-[#a9a3a0]",
};

const dateOf = (start: string, day: number) => new Date(Date.parse(`${start}T00:00:00Z`) + (day - 1) * 86_400_000).toISOString().slice(0, 10);

/** One day's plan as a quiet list. `past` rows go quiet, so the eye lands on what is next. */
export function DayPlan({ rows, past = 0 }: { rows: ItineraryRow[]; past?: number }) {
  return (
    <ol className="grid gap-3.5">
      {rows.map((r, i) => (
        <li key={r.time + r.title} className="grid grid-cols-[4.25rem_9px_minmax(0,1fr)] gap-x-3">
          <span className="tnum text-right text-[0.9375rem] leading-6 text-ink-muted">{clock12(r.time)}</span>
          <span aria-hidden className={`mt-2 h-[9px] w-[9px] rounded-full ${i < past ? "bg-paper-line" : DOT[r.kind]}`} />
          <span className="min-w-0">
            <span className={`block text-base leading-6 ${i < past ? "text-ink-muted" : "font-semibold text-ink"}`}>
              {r.title}
              {i < past ? <span className="sr-only">, done</span> : null}
            </span>
            {r.line && i >= past ? <span className="block text-[0.9375rem] leading-snug text-ink-muted">{r.line}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Every day of the trip, on its real date, closed until asked for. The day it is now opens by itself. */
export function TripDays({ days, start, today }: { days: ItineraryDay[]; start: string; today: number | null }) {
  return (
    <div className="border-t border-paper-line/70">
      {days.map((d) => (
        <details key={d.day} open={d.day === today} className="group border-b border-paper-line/70">
          <summary className="flex min-h-16 cursor-pointer items-center gap-4 py-3">
            <span className="tnum w-[5.5rem] flex-none whitespace-nowrap text-[0.9375rem] text-ink-muted">{shortDay(dateOf(start, d.day), true)}</span>
            <span className="min-w-0 flex-1 text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] text-ink">{d.title}</span>
            <HouseIcon name="chevronDown" size={18} className="flex-none text-ink-muted transition-transform duration-base ease-emphasis group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="pb-6 pt-1">
            <DayPlan rows={d.rows} />
          </div>
        </details>
      ))}
    </div>
  );
}
