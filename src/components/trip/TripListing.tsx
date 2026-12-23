"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useOrigin } from "@/components/origin/OriginContext";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { Icon } from "@/components/ui/Icon";
import { TripCard } from "./TripCard";
import { destinationName } from "@/data/destinations";
import { ORIGINS, originName } from "@/data/origins";
import { departsFrom, departureMonths, isOwnWay, nextDeparture, priceFrom } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { monthShort } from "@/lib/format";

type Length = "all" | "short" | "long";
type SortOrder = "soonest" | "price-asc" | "price-desc" | "seats";

/** The trips on a list page, with search, sort and filters. Filters open in a sheet, so the trips stay first. */
export function TripListing({ trips, showLength = true }: { trips: Trip[]; showLength?: boolean }) {
  const { origin, setOrigin, ready } = useOrigin();
  const [useOriginFilter, setUseOriginFilter] = useState(false);
  const [month, setMonth] = useState<string>("all");
  const [length, setLength] = useState<Length>("all");
  const [pace, setPace] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOrder>("soonest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const restored = useRef(false);
  const [, startTransition] = useTransition();

  const months = useMemo(() => [...new Set(trips.flatMap(departureMonths))].sort(), [trips]);
  const activeOrigin: OriginCity | undefined = ready && useOriginFilter ? origin : undefined;

  // What they picked lives in the address, so Back from a trip finds the same list.
  // Read before the first paint, or the full list would show for a moment. The server
  // renders the full list, so this cannot be the starting state.
  /* eslint-disable react-hooks/set-state-in-effect */
  useLayoutEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const [q, m, p, l, s] = ["q", "month", "pace", "length", "sort"].map((k) => sp.get(k) ?? "");
    if (q) setQuery(q);
    if (months.includes(m)) setMonth(m);
    if (["easy", "moderate", "active"].includes(p.toLowerCase())) setPace(p.toLowerCase());
    if (l === "short" || l === "long") setLength(l);
    if (s === "price-asc" || s === "price-desc" || s === "seats") setSortBy(s);
    if (sp.get("from") === "mine") setUseOriginFilter(true);
  }, [months]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    // The first pass still holds the defaults, not what was read above.
    if (!restored.current) {
      restored.current = true;
      return;
    }
    const sp = new URLSearchParams(window.location.search);
    const put = (key: string, value: string, off: string) => (value === off ? sp.delete(key) : sp.set(key, value));
    put("q", query.trim(), "");
    put("month", month, "all");
    put("pace", pace, "all");
    put("length", length, "all");
    put("sort", sortBy, "soonest");
    put("from", useOriginFilter ? "mine" : "", "");
    const qs = sp.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [query, month, pace, length, sortBy, useOriginFilter]);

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

  const picked: { key: string; label: string; clear: () => void }[] = [
    useOriginFilter && ready ? { key: "from", label: `From ${originName(origin)}`, clear: () => setUseOriginFilter(false) } : null,
    month !== "all" ? { key: "month", label: monthShort(month), clear: () => setMonth("all") } : null,
    showLength && length !== "all" ? { key: "length", label: length === "short" ? "Up to 4 days" : "5 days or more", clear: () => setLength("all") } : null,
    pace !== "all" ? { key: "pace", label: `${pace.charAt(0).toUpperCase()}${pace.slice(1)} pace`, clear: () => setPace("all") } : null,
  ].filter((x) => x !== null);

  return (
    <div className="grid gap-7 lg:gap-9">
      <div className="grid gap-3 md:flex md:items-center">
        <div className="relative min-w-0 flex-1 md:max-w-md">
          <HouseIcon name="search" size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="A place, or a kind of trip"
            aria-label="Search these trips"
            className="h-13 w-full rounded-full bg-paper-100 pl-[3.25rem] pr-20 text-base text-ink placeholder:text-ink-muted outline-none transition-shadow focus:shadow-[inset_0_0_0_2px_var(--color-ink)] [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button type="button" onClick={() => setQuery("")} className="absolute inset-y-1 right-1.5 cursor-pointer rounded-full px-3.5 text-[0.9375rem] font-semibold text-ink hover:bg-paper-line">
              Clear
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-2.5 md:ml-auto">
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className={`inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-base font-semibold transition-colors md:flex-none ${activeFilterCount > 0 ? "bg-ink text-ivory" : "bg-paper-100 text-ink hover:bg-paper-line"}`}
          >
            <Icon name="filters" size={18} strokeWidth={2} />
            {activeFilterCount > 0 ? `Filters, ${activeFilterCount} on` : "Filters"}
          </button>
          <div className="relative flex-1 md:flex-none">
            <select
              id="trip-sort"
              aria-label="Sort trips"
              value={sortBy}
              onChange={(e) => startTransition(() => setSortBy(e.target.value as SortOrder))}
              className="h-12 w-full cursor-pointer appearance-none rounded-full bg-paper-100 pl-5 pr-10 text-base font-semibold text-ink outline-none transition-colors hover:bg-paper-line focus-visible:shadow-[inset_0_0_0_2px_var(--color-ink)]"
            >
              <option value="soonest">Soonest</option>
              <option value="price-asc">Lowest price</option>
              <option value="price-desc">Highest price</option>
              <option value="seats">Filling up</option>
            </select>
            <HouseIcon name="chevronDown" size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink" />
          </div>
        </div>
      </div>

      <div className="-mt-1 flex min-h-11 flex-wrap items-center gap-2.5">
        <p className="mr-2 text-base font-semibold text-ink" aria-live="polite">
          {list.length} {list.length === 1 ? "trip" : "trips"}
          {activeOrigin ? ` from ${originName(activeOrigin)}` : ""}
        </p>
        {picked.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => startTransition(f.clear)}
            aria-label={`Remove filter: ${f.label}`}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-sky-soft pl-4 pr-3 text-[0.9375rem] font-semibold text-ink"
          >
            {f.label}
            <HouseIcon name="close" size={16} />
          </button>
        ))}
        {picked.length > 1 ? (
          <button type="button" onClick={reset} className="min-h-11 cursor-pointer px-2 text-[0.9375rem] font-semibold text-crimson underline-offset-4 hover:underline">
            Clear all
          </button>
        ) : null}
      </div>

      {list.length ? (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-14">
          {list.map((t, idx) => (
            <li key={t.slug} className="settle">
              <TripCard showType={false} trip={t} origin={activeOrigin} priority={idx < 3} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-start gap-3 rounded-[32px] bg-honey-soft px-6 py-9 lg:px-10 lg:py-12">
          <p className="h-section">Nothing matches that yet.</p>
          <p className="max-w-[48ch] text-base text-ink-soft lg:text-lg">Clear what you picked to see every trip, or tell us where you want to go.</p>
          <div className="mt-2 flex flex-wrap gap-2.5">
            <button type="button" className="btn btn-crimson" onClick={reset}>
              Show every trip
            </button>
            <Link href="/enquire/" className="btn btn-ghost-paper">
              Tell us where
            </Link>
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
          <h3 id="trip-filters-title" className="text-xl font-bold tracking-[-0.02em] text-ink">
            Filters
          </h3>
        }
        footer={
          <ModalFooter layout="between">
            <button
              type="button"
              onClick={reset}
              className="min-h-12 cursor-pointer rounded-full px-5 text-base font-semibold text-ink transition-colors hover:bg-paper-100"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="min-h-12 cursor-pointer rounded-full bg-crimson px-7 text-base font-semibold text-white transition-colors hover:bg-crimson-deep"
            >
              Show {list.length} {list.length === 1 ? "trip" : "trips"}
            </button>
          </ModalFooter>
        }
      >
        <div className="grid gap-6">
          {/* Leaving from */}
          <div className="grid gap-2.5">
            <span className="text-base font-semibold text-ink">Leaving from</span>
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
          <div className="grid gap-2.5">
            <span className="text-base font-semibold text-ink">Month</span>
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
            <div className="grid gap-2.5">
              <span className="text-base font-semibold text-ink">Length</span>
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
          <div className="grid gap-2.5">
            <span className="text-base font-semibold text-ink">Pace</span>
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
