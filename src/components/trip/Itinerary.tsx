"use client";

import Link from "next/link";
import { useOrigin } from "@/components/origin/OriginContext";
import { originName, ORIGINS } from "@/data/origins";
import { originsForTrip } from "@/data/queries";
import type { ItineraryRow, OriginCity, Trip } from "@/data/types";
import { Icon } from "@/components/ui/Icon";

/**
 * The Meridian timeline (plan §3): transit for the selected origin, the
 * Assembly point where everyone meets, then the shared Ground itinerary.
 * A vertical hairline carries times on the left, events on the right.
 */
const KIND_LABEL: Record<ItineraryRow["kind"], string> = {
  experience: "Experience",
  logistics: "",
  meal: "Meal",
  free: "Free time",
};

export function ItineraryFull({ trip }: { trip: Trip }) {
  const { origin, setOrigin } = useOrigin();
  const origins = originsForTrip(trip);
  const active: OriginCity | null = trip.transit ? (origins.includes(origin) ? origin : origins[0]) : null;
  const legs = trip.transit && active ? trip.transit[active] ?? [] : [];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
      {/* Transit */}
      <div className="min-w-0 rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6">
        {trip.transit ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="t-meta text-brass">Leaving from</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Choose your origin city">
                {ORIGINS.filter((o) => origins.includes(o.slug)).map((o) => (
                  <button key={o.slug} type="button" className="chip chip--paper" aria-pressed={o.slug === active} onClick={() => setOrigin(o.slug)}>
                    {o.name}
                  </button>
                ))}
              </div>
            </div>
            {active && !origins.includes(origin) ? (
              <p className="mt-4 text-[0.875rem] text-ink-muted">
                This trip doesn’t leave from {originName(origin)} yet. Showing {originName(active)}.
              </p>
            ) : null}
            <ol className="mt-5 grid gap-3">
              {legs.map((l, i) => (
                <li key={i} className="grid min-w-0 gap-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-6">
                  <span className="grid">
                    <span className="t-meta text-ink-muted">{l.depart}</span>
                    <span className="font-semibold">{l.from}</span>
                  </span>
                  <span className="flex min-w-0 items-center gap-2 text-brass">
                    <span className="h-px w-6 flex-none bg-current sm:w-10" />
                    <span className="t-meta">{l.mode}</span>
                    <span className="h-px w-6 flex-none bg-current sm:w-10" />
                  </span>
                  <span className="grid sm:text-right">
                    <span className="t-meta text-ink-muted">{l.arrive}</span>
                    <span className="font-semibold">{l.to}</span>
                  </span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="flex items-center gap-3">
            <Icon name="route" size={18} className="text-brass" />
            <span>
              <strong className="font-semibold">Make your own way.</strong>{" "}
              <span className="text-ink-muted">We share directions and options when you book.</span>
            </span>
          </p>
        )}
        <p className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-paper-line pt-4 text-[0.9375rem] min-w-0">
          <span className="t-meta text-brass shrink-0">Assembly</span>
          <span className="min-w-0 break-words">{trip.assembly}</span>
        </p>
      </div>

      {/* Ground itinerary */}
      <ol className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-12">
        {trip.itinerary.map((d) => (
          <li key={d.day} className="grid min-w-0 gap-5">
            <div className="flex items-baseline gap-4 border-b border-paper-line pb-3 min-w-0">
              <span className="font-[family-name:var(--font-display)] text-[3rem] font-light leading-none text-brass shrink-0">{String(d.day).padStart(2, "0")}</span>
              <h3 className="t-heading-m min-w-0">{d.title}</h3>
            </div>
            <ol className="relative grid min-w-0 gap-0">
              <span aria-hidden className="absolute bottom-3 left-[64px] top-3 w-px bg-paper-line sm:left-[84px]" />
              {d.rows.map((r, i) => (
                <li key={i} className="relative grid min-w-0 grid-cols-[64px_minmax(0,1fr)] gap-4 py-3 sm:grid-cols-[84px_minmax(0,1fr)] sm:gap-5">
                  <span className="tnum pt-0.5 text-[0.875rem] sm:text-[0.9375rem] font-semibold">{r.time}</span>
                  <span
                    aria-hidden
                    className={`absolute top-[18px] h-2.5 w-2.5 -translate-x-1/2 rotate-45 border ${
                      r.kind === "experience" ? "border-brass bg-champagne" : "border-ink/40 bg-paper-50"
                    } left-[64px] sm:left-[84px]`}
                  />
                  <span className="grid min-w-0 gap-1 pl-3">
                    <span className={r.kind === "experience" ? "font-[family-name:var(--font-display)] text-[1.375rem] font-light leading-tight" : "font-semibold"}>
                      {r.title}
                    </span>
                    {r.line ? <span className="text-[0.9375rem] text-ink-muted">{r.line}</span> : null}
                    {KIND_LABEL[r.kind] || r.duration ? (
                      <span className="t-meta text-ink-muted">
                        {[KIND_LABEL[r.kind], r.duration].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>

      {/* Black Tomato-style Customization Prompt */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6">
        <div className="max-w-md">
          <p className="t-meta text-brass">Curator’s flexibility</p>
          <p className="text-[0.9375rem] font-medium text-ink mt-1">
            Every itinerary can be adapted to your preferred rhythm.
          </p>
          <p className="text-[0.8125rem] text-ink-muted mt-0.5">
            Looking to extend nights, adjust pacing, or reserve a private departure?
          </p>
        </div>
        <Link
          href={`/enquire/?trip=${trip.slug}`}
          className="btn btn-ghost-paper !min-h-9 !px-4 !text-[0.75rem]"
        >
          Discuss with Route Curator →
        </Link>
      </div>
    </div>
  );
}
