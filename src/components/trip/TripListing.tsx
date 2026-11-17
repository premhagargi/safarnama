"use client";

import { useMemo, useState, useTransition } from "react";
import { useOrigin } from "@/components/origin/OriginContext";
import { TripCard } from "./TripCard";
import { ORIGINS, originName } from "@/data/origins";
import { departsFrom, departureMonths, nextDeparture } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { monthShort } from "@/lib/format";

type Length = "all" | "short" | "long";

/**
 * Filterable grid: origin, month, length. Pure client-side over static data.
 * The server-rendered HTML lists every trip (default: all origins), so the
 * page is complete for crawlers and no-JS visitors.
 */
export function TripListing({ trips, showLength = true }: { trips: Trip[]; showLength?: boolean }) {
  const { origin, setOrigin, ready } = useOrigin();
  const [useOriginFilter, setUseOriginFilter] = useState(true);
  const [month, setMonth] = useState<string>("all");
  const [length, setLength] = useState<Length>("all");
  const [pace, setPace] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [, startTransition] = useTransition();

  const months = useMemo(() => [...new Set(trips.flatMap(departureMonths))].sort(), [trips]);
  const activeOrigin: OriginCity | undefined = ready && useOriginFilter ? origin : undefined;

  const list = trips
    .filter((t) => (activeOrigin ? departsFrom(t, activeOrigin) : true))
    .filter((t) => (month === "all" ? true : departureMonths(t).includes(month)))
    .filter((t) => (length === "all" ? true : length === "short" ? t.days <= 4 : t.days > 4))
    .filter((t) => (pace === "all" ? true : t.pace.toLowerCase() === pace.toLowerCase()))
    .filter((t) => {
      if (!query.trim()) return true;
      const q = query.toLowerCase().trim();
      return (
        t.name.toLowerCase().includes(q) ||
        t.subline.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        t.bestFor.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (nextDeparture(a, activeOrigin)?.departure.start ?? "9").localeCompare(nextDeparture(b, activeOrigin)?.departure.start ?? "9"));

  const reset = () => {
    startTransition(() => {
      setUseOriginFilter(false);
      setMonth("all");
      setLength("all");
      setPace("all");
      setQuery("");
    });
  };

  return (
    <div className="grid gap-8">
      {/* Search & discovery bar (EaseOTrip inspired) */}
      <div className="relative max-w-xl">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by destination, pace, or experience (e.g. Hampi, Gokarna, Safari)..."
          className="w-full rounded border border-paper-line bg-paper-0 px-4 py-2.5 pl-10 text-[0.875rem] text-ink placeholder:text-ink-muted/70 focus:border-brass focus:outline-none focus:ring-1 focus:ring-brass"
        />
        <svg className="absolute left-3.5 top-3 h-4 w-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-3 top-2.5 text-xs text-ink-muted hover:text-ink"
          >
            Clear
          </button>
        ) : null}
      </div>

      <div className="grid gap-5 border-y border-paper-line py-5" role="group" aria-label="Filter trips">
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-meta mr-2 w-full text-ink-muted sm:w-24">Leaving from</span>
          <button
            type="button"
            className="chip chip--paper"
            aria-pressed={!useOriginFilter}
            onClick={() => startTransition(() => setUseOriginFilter(false))}
          >
            Any city
          </button>
          {ORIGINS.map((o) => (
            <button
              key={o.slug}
              type="button"
              className="chip chip--paper"
              aria-pressed={useOriginFilter && ready && origin === o.slug}
              onClick={() => {
                setOrigin(o.slug);
                startTransition(() => setUseOriginFilter(true));
              }}
            >
              {o.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-meta mr-2 w-full text-ink-muted sm:w-24">Month</span>
          <button
            type="button"
            className="chip chip--paper"
            aria-pressed={month === "all"}
            onClick={() => startTransition(() => setMonth("all"))}
          >
            Any month
          </button>
          {months.map((m) => (
            <button
              key={m}
              type="button"
              className="chip chip--paper tnum"
              aria-pressed={month === m}
              onClick={() => startTransition(() => setMonth(m))}
            >
              {monthShort(m)}
            </button>
          ))}
        </div>
        {showLength ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="t-meta mr-2 w-full text-ink-muted sm:w-24">Length</span>
            {(
              [
                ["all", "Any length"],
                ["short", "Up to 4 days"],
                ["long", "5 days or more"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                className="chip chip--paper"
                aria-pressed={length === v}
                onClick={() => startTransition(() => setLength(v))}
              >
                {l}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-meta mr-2 w-full text-ink-muted sm:w-24">Pace</span>
          {(
            [
              ["all", "Any pace"],
              ["easy", "Easy"],
              ["moderate", "Moderate"],
              ["active", "Active"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              className="chip chip--paper"
              aria-pressed={pace === v}
              onClick={() => startTransition(() => setPace(v))}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[0.9375rem] text-ink-muted" aria-live="polite">
        {list.length} {list.length === 1 ? "trip" : "trips"}
        {activeOrigin ? ` leaving from ${originName(activeOrigin)}` : ""}
        {month !== "all" ? ` in ${monthShort(month)}` : ""}
        {pace !== "all" ? ` · ${pace} pace` : ""}
        {query ? ` matching “${query}”` : ""}
      </p>

      {list.length ? (
        <ul className="gsap-stagger grid gap-6 sm:grid-cols-2 xl:grid-cols-3 xl:gap-8">
          {list.map((t, idx) => (
            <li key={t.slug}>
              <TripCard trip={t} origin={activeOrigin} priority={idx < 3} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-start gap-4 border border-dashed border-paper-line bg-paper-0 p-8">
          <p className="t-heading-m">Nothing matches, yet.</p>
          <p className="text-ink-muted">New dates open regularly. Try another month or city, or ask us.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-ghost-paper" onClick={reset}>
              Clear filters
            </button>
            <a href="/enquire/" className="btn btn-primary-paper">
              Ask us
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
