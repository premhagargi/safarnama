"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useOrigin } from "@/components/origin/OriginContext";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { TripCardSkeletonGrid } from "@/components/ui/PageSkeletons";
import { TripCard } from "./TripCard";
import { destinationName } from "@/data/destinations";
import { ORIGINS, originName } from "@/data/origins";
import { departsFrom, departureMonths, isOwnWay, nextDeparture, priceFrom } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { monthShort } from "@/lib/format";

type Length = "all" | "short" | "long";
type SortOrder = "soonest" | "price-asc" | "price-desc" | "seats";

/**
 * Trips-first listing:
 * - Compact single-row Search pill + Filters modal trigger
 * - Immediately displays trip cards above the fold
 * - All filter controls live inside a content-sized bottom-sheet Modal
 */
export function TripListing({ trips, showLength = true }: { trips: Trip[]; showLength?: boolean }) {
  const { origin, setOrigin, ready } = useOrigin();
  const [useOriginFilter, setUseOriginFilter] = useState(false);
  const [month, setMonth] = useState<string>("all");
  const [length, setLength] = useState<Length>("all");
  const [pace, setPace] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOrder>("soonest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [refining, setRefining] = useState(false);
  const didMount = useRef(false);
  const [, startTransition] = useTransition();

  const months = useMemo(() => [...new Set(trips.flatMap(departureMonths))].sort(), [trips]);
  const activeOrigin: OriginCity | undefined = ready && useOriginFilter ? origin : undefined;

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const qParam = sp.get("q");
    const monthParam = sp.get("month");
    const paceParam = sp.get("pace")?.toLowerCase();
    if (qParam) setQuery(qParam);
    if (monthParam && months.includes(monthParam)) setMonth(monthParam);
    if (paceParam && (paceParam === "easy" || paceParam === "moderate" || paceParam === "active")) {
      setPace(paceParam);
    }
  }, [months]);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    setRefining(true);
    const t = setTimeout(() => setRefining(false), 260);
    return () => clearTimeout(t);
  }, [useOriginFilter, origin, month, length, pace, query, sortBy]);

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
        destinationName(t.destination).toLowerCase().includes(q) ||
        t.bestFor.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const originA = isOwnWay(a) ? undefined : activeOrigin;
      const originB = isOwnWay(b) ? undefined : activeOrigin;
      if (sortBy === "price-asc") {
        return (priceFrom(a, originA) ?? 0) - (priceFrom(b, originB) ?? 0);
      }
      if (sortBy === "price-desc") {
        return (priceFrom(b, originB) ?? 0) - (priceFrom(a, originA) ?? 0);
      }
      if (sortBy === "seats") {
        const sA = nextDeparture(a, originA)?.origin.seatsAvailable ?? 99;
        const sB = nextDeparture(b, originB)?.origin.seatsAvailable ?? 99;
        return sA - sB;
      }
      return (nextDeparture(a, activeOrigin)?.departure.start ?? "9").localeCompare(
        nextDeparture(b, activeOrigin)?.departure.start ?? "9"
      );
    });

  const activeFilterCount =
    (useOriginFilter ? 1 : 0) +
    (month !== "all" ? 1 : 0) +
    (showLength && length !== "all" ? 1 : 0) +
    (pace !== "all" ? 1 : 0);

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
    <div className="grid gap-6">
      {/* Compact single-row Search pill + Filters button */}
      <div className="flex items-center gap-2.5">
        <div className="relative min-w-0 flex-1">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search destinations, experiences, or pace…"
            aria-label="Search trips"
            className="h-11 w-full rounded-full border border-paper-line bg-paper-0 pl-10 pr-16 text-base text-ink placeholder:text-ink-muted/70 shadow-xs outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
          />
          <svg
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-crimson"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 t-meta text-ink-muted hover:text-ink cursor-pointer"
            >
              Clear
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 t-body-sm font-semibold transition-colors cursor-pointer ${
            activeFilterCount > 0
              ? "border-crimson bg-crimson/5 text-crimson"
              : "border-paper-line bg-paper-0 text-ink hover:border-ink/40"
          }`}
          aria-label="Open filters"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="4" y1="21" x2="4" y2="14" />
            <line x1="4" y1="10" x2="4" y2="3" />
            <line x1="12" y1="21" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12" y2="3" />
            <line x1="20" y1="21" x2="20" y2="16" />
            <line x1="20" y1="12" x2="20" y2="3" />
            <line x1="1" y1="14" x2="7" y2="14" />
            <line x1="9" y1="8" x2="15" y2="8" />
            <line x1="17" y1="16" x2="23" y2="16" />
          </svg>
          <span>Filters</span>
          {activeFilterCount > 0 ? (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-crimson px-1.5 text-[0.6875rem] font-bold text-ivory">
              {activeFilterCount}
            </span>
          ) : null}
        </button>
      </div>

      {/* Active Dismissible Filter Chips */}
      {activeFilterCount > 0 ? (
        <div className="flex flex-wrap items-center gap-2 -mt-2" aria-label="Active filters">
          {useOriginFilter && ready ? (
            <button
              type="button"
              onClick={() => startTransition(() => setUseOriginFilter(false))}
              className="inline-flex items-center gap-1.5 rounded-full border border-paper-line bg-paper-0 px-3 py-1 text-xs font-medium text-ink hover:border-crimson hover:text-crimson transition-colors cursor-pointer"
            >
              <span>From {originName(origin)}</span>
              <span aria-hidden>×</span>
            </button>
          ) : null}
          {month !== "all" ? (
            <button
              type="button"
              onClick={() => startTransition(() => setMonth("all"))}
              className="inline-flex items-center gap-1.5 rounded-full border border-paper-line bg-paper-0 px-3 py-1 text-xs font-medium text-ink hover:border-crimson hover:text-crimson transition-colors cursor-pointer"
            >
              <span>{monthShort(month)}</span>
              <span aria-hidden>×</span>
            </button>
          ) : null}
          {showLength && length !== "all" ? (
            <button
              type="button"
              onClick={() => startTransition(() => setLength("all"))}
              className="inline-flex items-center gap-1.5 rounded-full border border-paper-line bg-paper-0 px-3 py-1 text-xs font-medium text-ink hover:border-crimson hover:text-crimson transition-colors cursor-pointer"
            >
              <span>{length === "short" ? "Up to 4 days" : "5 days or more"}</span>
              <span aria-hidden>×</span>
            </button>
          ) : null}
          {pace !== "all" ? (
            <button
              type="button"
              onClick={() => startTransition(() => setPace("all"))}
              className="inline-flex items-center gap-1.5 rounded-full border border-paper-line bg-paper-0 px-3 py-1 text-xs font-medium text-ink capitalize hover:border-crimson hover:text-crimson transition-colors cursor-pointer"
            >
              <span>{pace} pace</span>
              <span aria-hidden>×</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={reset}
            className="px-2 py-1 text-xs font-semibold text-crimson hover:underline cursor-pointer"
          >
            Clear all
          </button>
        </div>
      ) : null}

      {/* Results count & Sort */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="t-title text-ink" aria-live="polite">
          {list.length} {list.length === 1 ? "curated journey" : "curated journeys"}
          {activeOrigin ? ` from ${originName(activeOrigin)}` : ""}
        </p>

        <div className="flex items-center gap-2">
          <label htmlFor="trip-sort" className="t-meta text-ink-muted sr-only sm:not-sr-only">
            Sort
          </label>
          <select
            id="trip-sort"
            aria-label="Sort journeys"
            value={sortBy}
            onChange={(e) => startTransition(() => setSortBy(e.target.value as SortOrder))}
            className="h-9 rounded-full border border-paper-line bg-paper-0 px-3.5 text-xs font-semibold text-ink outline-none hover:border-ink/40 focus:border-ink cursor-pointer"
          >
            <option value="soonest">Next departure</option>
            <option value="price-asc">Price: Low to high</option>
            <option value="price-desc">Price: High to low</option>
            <option value="seats">Fewest seats left</option>
          </select>
        </div>
      </div>

      {/* Clean Responsive Card Grid (with brief shimmer on interactive search/filter/sort) */}
      {refining ? (
        <TripCardSkeletonGrid count={Math.min(6, Math.max(3, list.length))} />
      ) : list.length ? (
        <ul className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t, idx) => (
            <li key={t.slug}>
              <TripCard trip={t} origin={activeOrigin} priority={idx < 6} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="oxd-card">
          <div className="oxd-card__surface grid justify-items-start gap-4 border border-dashed border-paper-line p-7">
            <p className="t-title-l text-ink">Nothing matches, yet.</p>
            <p className="t-body-sm text-ink-muted">
              New dates open regularly. Try adjusting your filters or ask our team.
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-ghost-paper" onClick={reset}>
                Clear filters
              </button>
              <a href="/enquire/" className="btn btn-crimson">
                Ask us
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Sheet Filters Modal */}
      <Modal
        isOpen={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        size="md"
        labelledBy="trip-filters-title"
        header={
          <h3 id="trip-filters-title" className="t-title text-ink">
            Filters
          </h3>
        }
        footer={
          <ModalFooter layout="between">
            <button
              type="button"
              onClick={reset}
              className="h-11 rounded-full border border-paper-line bg-paper-0 px-5 t-label text-ink-soft hover:bg-paper-100 transition-colors cursor-pointer"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="h-11 rounded-full bg-crimson px-6 t-label text-ivory hover:bg-crimson-deep transition-colors cursor-pointer"
            >
              Show {list.length} {list.length === 1 ? "trip" : "trips"}
            </button>
          </ModalFooter>
        }
      >
        <div className="grid gap-6">
          {/* Leaving from */}
          <div className="grid gap-2.5">
            <span className="t-label text-ink-muted">Leaving from</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="chip chip--paper cursor-pointer"
                aria-pressed={!useOriginFilter}
                onClick={() => startTransition(() => setUseOriginFilter(false))}
              >
                Any city
              </button>
              {ORIGINS.map((o) => (
                <button
                  key={o.slug}
                  type="button"
                  className="chip chip--paper cursor-pointer"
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
          </div>

          {/* Month */}
          <div className="grid gap-2.5 border-t border-paper-line pt-5">
            <span className="t-label text-ink-muted">Month</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="chip chip--paper cursor-pointer"
                aria-pressed={month === "all"}
                onClick={() => startTransition(() => setMonth("all"))}
              >
                Any month
              </button>
              {months.map((m) => (
                <button
                  key={m}
                  type="button"
                  className="chip chip--paper tnum cursor-pointer"
                  aria-pressed={month === m}
                  onClick={() => startTransition(() => setMonth(m))}
                >
                  {monthShort(m)}
                </button>
              ))}
            </div>
          </div>

          {/* Length */}
          {showLength ? (
            <div className="grid gap-2.5 border-t border-paper-line pt-5">
              <span className="t-label text-ink-muted">Length</span>
              <div className="flex flex-wrap gap-2">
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
                    className="chip chip--paper cursor-pointer"
                    aria-pressed={length === v}
                    onClick={() => startTransition(() => setLength(v))}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Pace */}
          <div className="grid gap-2.5 border-t border-paper-line pt-5">
            <span className="t-label text-ink-muted">Pace</span>
            <div className="flex flex-wrap gap-2">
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
                  className="chip chip--paper cursor-pointer"
                  aria-pressed={pace === v}
                  onClick={() => startTransition(() => setPace(v))}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
