"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TripCard } from "@/components/trip/TripCard";
import { Icon } from "@/components/ui/Icon";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { useOrigin } from "@/components/origin/OriginContext";
import { DESTINATIONS, getDestination } from "@/data/destinations";
import { ORIGINS, originName } from "@/data/origins";
import {
  allDepartureMonths,
  departsFrom,
  departureMonths,
  nextDeparture,
  priceFrom,
} from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { monthLabel, monthShort, shortDate } from "@/lib/format";
import { getSearchSuggestions, type SearchSuggestion } from "@/lib/search-suggestions";
import { liveSeatsForTrip, useLivePackages } from "@/lib/use-live-packages";

export interface InitialSearchParams {
  q?: string;
  destination?: string;
  month?: string;
  from?: string;
  to?: string;
  guests?: number;
  adults?: number;
  children?: number;
  type?: string;
  searched?: boolean;
}

type SortOrder = "soonest" | "price-asc" | "price-desc" | "seats";

const TRIP_TYPE_FILTERS = [
  "All",
  "Leisure",
  "Guided Group Tour",
  "Stay-led Vacation",
  "Adventure & Frontier",
  "Culture & Heritage",
] as const;

function parsePositiveInt(val: string | null): number | undefined {
  if (!val) return undefined;
  const n = Number.parseInt(val, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function readSearchParams(sp: Pick<URLSearchParams, "get">): InitialSearchParams {
  return {
    q: sp.get("q") ?? undefined,
    destination: sp.get("destination") ?? undefined,
    month: sp.get("month") ?? undefined,
    from: sp.get("from") ?? undefined,
    to: sp.get("to") ?? undefined,
    guests: parsePositiveInt(sp.get("guests")),
    adults: parsePositiveInt(sp.get("adults")),
    children: parsePositiveInt(sp.get("children")),
    type: sp.get("type") ?? undefined,
    searched: sp.get("searched") === "1",
  };
}

export function SearchResultsView({
  trips,
  initial: initialProp,
}: {
  trips: Trip[];
  initial?: InitialSearchParams;
}) {
  const searchParams = useSearchParams();
  const initial = useMemo(
    () => initialProp ?? readSearchParams(searchParams),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const lastWrittenQsRef = useRef<string>(searchParams.toString());
  const { origin, setOrigin, ready } = useOrigin();
  const { liveBySlug, loading: liveLoading } = useLivePackages(450);
  const [, startTransition] = useTransition();

  const [query, setQuery] = useState(initial.q ?? "");
  const [destinationSlug, setDestinationSlug] = useState(initial.destination ?? "");
  const [month, setMonth] = useState(initial.month ?? "all");
  const [fromDate, setFromDate] = useState(initial.from ?? "");
  const [toDate, setToDate] = useState(initial.to ?? "");
  const [tripType, setTripType] = useState(initial.type || "All");
  const [adults, setAdults] = useState(initial.adults ?? Math.max(1, initial.guests ?? 2));
  const [children, setChildren] = useState(initial.children ?? 0);
  const [useOriginFilter, setUseOriginFilter] = useState(false);
  const [sortBy, setSortBy] = useState<SortOrder>("soonest");

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [filtersModalOpen, setFiltersModalOpen] = useState(false);
  const [mobileShowAll, setMobileShowAll] = useState(Boolean(initial.searched));

  const searchParamsString = searchParams.toString();
  useEffect(() => {
    if (searchParamsString === lastWrittenQsRef.current) return;
    lastWrittenQsRef.current = searchParamsString;
    const next = readSearchParams(searchParams);
    setQuery(next.q ?? "");
    setDestinationSlug(next.destination ?? "");
    setMonth(next.month ?? "all");
    setFromDate(next.from ?? "");
    setToDate(next.to ?? "");
    setTripType(next.type || "All");
    setAdults(next.adults ?? Math.max(1, next.guests ?? 2));
    setChildren(next.children ?? 0);
    setMobileShowAll(Boolean(next.searched));
  }, [searchParams, searchParamsString]);

  const desktopSearchBoxRef = useRef<HTMLDivElement>(null);
  const mobileSearchBoxRef = useRef<HTMLDivElement>(null);

  const totalGuests = adults + children;
  const availableMonths = useMemo(() => allDepartureMonths(), []);
  const activeOrigin: OriginCity | undefined = ready && useOriginFilter ? origin : undefined;

  const suggestions = useMemo(() => getSearchSuggestions(query, 5), [query]);
  const showSuggestionList =
    showSuggestions && query.trim().length >= 2 && suggestions.length > 0;

  useEffect(() => {
    if (!showSuggestions) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = desktopSearchBoxRef.current?.contains(target);
      const inMobile = mobileSearchBoxRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [showSuggestions]);

  const syncUrl = (next: {
    q?: string;
    destination?: string;
    month?: string;
    from?: string;
    to?: string;
    type?: string;
    adults?: number;
    children?: number;
    searched?: boolean;
  }) => {
    const params = new URLSearchParams();
    const nextQ = next.q !== undefined ? next.q : query;
    const nextDest = next.destination !== undefined ? next.destination : destinationSlug;
    const nextMonth = next.month !== undefined ? next.month : month;
    const nextFrom = next.from !== undefined ? next.from : fromDate;
    const nextTo = next.to !== undefined ? next.to : toDate;
    const nextType = next.type !== undefined ? next.type : tripType;
    const nextAdults = next.adults !== undefined ? next.adults : adults;
    const nextChildren = next.children !== undefined ? next.children : children;
    const isSearched = next.searched !== undefined ? next.searched : mobileShowAll;

    if (nextDest) params.set("destination", nextDest);
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextMonth && nextMonth !== "all") params.set("month", nextMonth);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    if (nextType && nextType !== "All") params.set("type", nextType);
    if (isSearched) params.set("searched", "1");
    if (nextAdults !== 2 || nextChildren > 0 || isSearched || nextQ.trim() || nextDest) {
      params.set("adults", String(nextAdults));
      if (nextChildren > 0) params.set("children", String(nextChildren));
      params.set("guests", String(nextAdults + nextChildren));
    }

    const qs = params.toString();
    lastWrittenQsRef.current = qs;
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", qs ? `/search/?${qs}` : "/search/");
    }
  };

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    const slug = item.kind === "destination" && item.destinationSlug ? item.destinationSlug : "";
    setQuery(item.queryText);
    setDestinationSlug(slug);
    setShowSuggestions(false);
    setHighlightedIdx(-1);
    syncUrl({ q: item.queryText, destination: slug });
  };

  const applyTypeFilter = (t: Trip, selectedType: string): boolean => {
    if (!selectedType || selectedType === "All" || selectedType === "Leisure") return true;
    if (selectedType === "Guided Group Tour") return t.type === "tour";
    if (selectedType === "Stay-led Vacation") return t.type === "vacation";
    if (selectedType === "Adventure & Frontier") return t.pace === "Active";
    if (selectedType === "Culture & Heritage") return t.pace === "Easy" || t.pace === "Moderate";
    return true;
  };

  const baseMatches = useMemo(() => {
    return trips
      .filter((t) => (activeOrigin ? departsFrom(t, activeOrigin) : true))
      .filter((t) => applyTypeFilter(t, tripType))
      .filter((t) => {
        if (destinationSlug && t.destination !== destinationSlug) return false;
        if (!query.trim()) return true;
        const q = query.toLowerCase().trim();
        const dest = getDestination(t.destination);
        return (
          t.name.toLowerCase().includes(q) ||
          t.subline.toLowerCase().includes(q) ||
          t.destination.toLowerCase().includes(q) ||
          dest.city.toLowerCase().includes(q) ||
          dest.region.toLowerCase().includes(q) ||
          t.bestFor.toLowerCase().includes(q)
        );
      });
  }, [trips, activeOrigin, tripType, destinationSlug, query]);

  const exactMatches = useMemo(() => {
    return baseMatches.filter((t) => {
      if (month !== "all" && !departureMonths(t).includes(month)) {
        return false;
      }
      if (fromDate) {
        const rangeEnd = toDate || fromDate;
        const overlaps = t.departures.some(
          (d) => d.end >= fromDate && d.start <= rangeEnd
        );
        if (!overlaps) return false;
      }
      if (totalGuests > 1) {
        const seats = liveSeatsForTrip(t, liveBySlug, activeOrigin);
        if (seats < totalGuests) return false;
      }
      return true;
    });
  }, [baseMatches, month, fromDate, toDate, totalGuests, liveBySlug, activeOrigin]);

  const dateOrCapacityFallbackUsed =
    exactMatches.length === 0 &&
    baseMatches.length > 0 &&
    (month !== "all" || Boolean(fromDate) || totalGuests > 1);

  const results = useMemo(() => {
    const source = dateOrCapacityFallbackUsed ? baseMatches : exactMatches;
    return [...source].sort((a, b) => {
      const originA = a.transit === null ? undefined : activeOrigin;
      const originB = b.transit === null ? undefined : activeOrigin;
      if (sortBy === "price-asc") {
        return (priceFrom(a, originA) ?? 0) - (priceFrom(b, originB) ?? 0);
      }
      if (sortBy === "price-desc") {
        return (priceFrom(b, originB) ?? 0) - (priceFrom(a, originA) ?? 0);
      }
      if (sortBy === "seats") {
        return liveSeatsForTrip(a, liveBySlug, originA) - liveSeatsForTrip(b, liveBySlug, originB);
      }
      return (nextDeparture(a, activeOrigin)?.departure.start ?? "9").localeCompare(
        nextDeparture(b, activeOrigin)?.departure.start ?? "9"
      );
    });
  }, [dateOrCapacityFallbackUsed, baseMatches, exactMatches, activeOrigin, sortBy, liveBySlug]);

  // Featured trips for initial mobile view: soonest upcoming departures
  const featuredTrips = useMemo(() => {
    return [...trips]
      .sort((a, b) =>
        (nextDeparture(a)?.departure.start ?? "9").localeCompare(
          nextDeparture(b)?.departure.start ?? "9"
        )
      )
      .slice(0, 6);
  }, [trips]);

  const selectedDestObj = useMemo(
    () => DESTINATIONS.find((d) => d.slug === destinationSlug) ?? null,
    [destinationSlug]
  );

  const dateSummary = useMemo(() => {
    if (fromDate && toDate) return `${shortDate(fromDate)} – ${shortDate(toDate)}`;
    if (fromDate) return `From ${shortDate(fromDate)}`;
    if (month !== "all") return monthLabel(month);
    return "Flexible dates";
  }, [fromDate, toDate, month]);

  const activeFilterCount =
    (month !== "all" ? 1 : 0) +
    (fromDate ? 1 : 0) +
    (tripType && tripType !== "All" ? 1 : 0) +
    (adults !== 2 || children > 0 ? 1 : 0) +
    (useOriginFilter ? 1 : 0) +
    (sortBy !== "soonest" ? 1 : 0);

  const hasActiveSearchOnMobile = Boolean(
    mobileShowAll ||
      query.trim() ||
      destinationSlug ||
      month !== "all" ||
      fromDate ||
      (tripType && tripType !== "All") ||
      useOriginFilter ||
      adults !== 2 ||
      children > 0
  );

  const hasAnyResettableState = Boolean(
    hasActiveSearchOnMobile || sortBy !== "soonest"
  );

  const clearAll = () => {
    startTransition(() => {
      setQuery("");
      setDestinationSlug("");
      setMonth("all");
      setFromDate("");
      setToDate("");
      setTripType("All");
      setAdults(2);
      setChildren(0);
      setUseOriginFilter(false);
      setSortBy("soonest");
      setMobileShowAll(false);
      setShowSuggestions(false);
    });
    lastWrittenQsRef.current = "";
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/search/");
    }
  };

  const buildTripHrefQuery = (t: Trip): string | undefined => {
    const sp = new URLSearchParams();
    if (totalGuests !== 2) sp.set("guests", String(totalGuests));
    const depMatch = month !== "all"
      ? t.departures.find((d) => d.start.startsWith(month))
      : nextDeparture(t, activeOrigin)?.departure;
    if (depMatch) sp.set("dep", depMatch.id);
    const str = sp.toString();
    return str || undefined;
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (query.trim().length >= 2) {
        setShowSuggestions(true);
        setHighlightedIdx((prev) => (suggestions.length ? (prev + 1) % suggestions.length : -1));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (query.trim().length >= 2) {
        setShowSuggestions(true);
        setHighlightedIdx((prev) =>
          suggestions.length ? (prev <= 0 ? suggestions.length - 1 : prev - 1) : -1
        );
      }
    } else if (e.key === "Enter" && showSuggestionList && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[highlightedIdx]);
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════════════════
          MOBILE SEARCH EXPERIENCE (< 768px)
          - No logo, no hamburger menu, no footer
          - Top Back link -> Search input + Crimson Filters CTA button
          - Initial state: zero vertical scroll + horizontal Featured Trips rail
          - Active state: vertical TripCard results matching desktop cards
         ═══════════════════════════════════════════════════════════════════════ */}
      <div
        className={`md:hidden bg-paper-50 text-ink px-4 pt-3.5 ${
          hasActiveSearchOnMobile
            ? "min-h-[100svh] pb-10"
            : "h-[100svh] overflow-hidden flex flex-col pb-4"
        }`}
      >
        <div className="flex flex-col gap-3">
          {/* Top Navigation: Back icon + text ONLY (no logo, no menu) */}
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 text-sm font-semibold text-ink hover:text-crimson transition-colors"
            >
              <Icon name="arrowLeft" size={18} strokeWidth={2} />
              <span>Back</span>
            </Link>

            {hasAnyResettableState ? (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-semibold text-crimson hover:underline cursor-pointer"
              >
                Clear
              </button>
            ) : null}
          </div>

          {/* Search Input + Separate Filters CTA on the Right */}
          <div className="flex items-center gap-2.5">
            <div ref={mobileSearchBoxRef} className="relative min-w-0 flex-1">
              <label className="relative block">
                <span className="sr-only">Search destinations or trips</span>
                <input
                  type="text"
                  role="combobox"
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-expanded={showSuggestionList}
                  aria-controls="mobile-search-suggestions"
                  value={query}
                  onFocus={() => {
                    if (query.trim().length >= 2) setShowSuggestions(true);
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    if (destinationSlug) setDestinationSlug("");
                    setHighlightedIdx(-1);
                    setShowSuggestions(val.trim().length >= 2);
                    syncUrl({ q: val, destination: "" });
                  }}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Search destinations, trips…"
                  className="h-12 w-full rounded-2xl border border-paper-line bg-paper-0 pl-10 pr-8 text-sm text-ink placeholder:text-ink-muted/75 shadow-2xs outline-none focus:border-crimson"
                />
                <Icon
                  name="search"
                  size={16}
                  strokeWidth={2}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Clear search text"
                    onClick={() => {
                      setQuery("");
                      setDestinationSlug("");
                      setShowSuggestions(false);
                      syncUrl({ q: "", destination: "" });
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1 text-base text-ink-muted hover:text-ink cursor-pointer"
                  >
                    ×
                  </button>
                ) : null}
              </label>

              {showSuggestionList ? (
                <div
                  id="mobile-search-suggestions"
                  role="listbox"
                  aria-label="Destination suggestions"
                  className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-paper-line bg-paper-0 p-1.5 shadow-xl"
                >
                  <div className="grid max-h-[180px] gap-0.5 overflow-y-auto">
                    {suggestions.map((item, idx) => {
                      const active = idx === highlightedIdx;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelectSuggestion(item)}
                          className={`block w-full truncate rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer ${
                            active ? "bg-crimson/10 text-crimson" : "text-ink hover:bg-paper-100"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Filters CTA Button */}
            <button
              type="button"
              onClick={() => setFiltersModalOpen(true)}
              aria-label={`Open filters${activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ""}`}
              className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-crimson text-ivory shadow-xs transition-colors hover:bg-crimson-deep active:scale-95 cursor-pointer"
            >
              <Icon name="filters" size={18} strokeWidth={2} />
              {activeFilterCount > 0 ? (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-paper-50 bg-crimson-deep px-1 text-[0.625rem] font-bold text-ivory">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
          </div>

          {/* Quick 1-row Trip Category Pills */}
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5">
            {(
              [
                ["All", "All"],
                ["Guided Group Tour", "Tours"],
                ["Stay-led Vacation", "Vacations"],
                ["Adventure & Frontier", "Adventure"],
                ["Culture & Heritage", "Culture"],
              ] as const
            ).map(([val, label]) => {
              const active = tripType === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTripType(val);
                    syncUrl({ type: val });
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-crimson text-ivory"
                      : "border border-paper-line bg-paper-0 text-ink-soft hover:border-ink/40"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Initial Zero-Scroll View: Horizontal Featured Trips Rail */}
        {!hasActiveSearchOnMobile ? (
          <div className="mt-6 flex min-h-0 flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-[family-name:var(--font-display)] text-xl font-medium text-ink">
                Featured trips
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMobileShowAll(true);
                  syncUrl({ searched: true });
                }}
                className="text-xs font-semibold text-crimson hover:underline cursor-pointer"
              >
                See all →
              </button>
            </div>

            <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3.5 overflow-x-auto px-4 pb-1">
              {featuredTrips.map((t, idx) => (
                <li
                  key={t.slug}
                  className="w-[75vw] max-w-[292px] shrink-0 snap-start"
                >
                  <TripCard
                    trip={t}
                    priority={idx < 2}
                    liveSeats={liveBySlug ? liveSeatsForTrip(t, liveBySlug) : undefined}
                    seatsLoading={liveLoading}
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          /* Active Search Results View on Mobile (vertical scroll, no footer) */
          <div className="mt-4 grid gap-4">
            {dateOrCapacityFallbackUsed ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-paper-line bg-paper-100/70 px-4 py-3 text-xs text-ink">
                <p>
                  No departures exactly matched{" "}
                  <strong>
                    {dateSummary} · {totalGuests} {totalGuests === 1 ? "guest" : "guests"}
                  </strong>
                  . Showing closest matches.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMonth("all");
                    setFromDate("");
                    setToDate("");
                    setAdults(2);
                    setChildren(0);
                    syncUrl({ month: "all", from: "", to: "", adults: 2, children: 0 });
                  }}
                  className="font-semibold text-crimson underline underline-offset-4 cursor-pointer"
                >
                  Reset constraints
                </button>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 border-b border-paper-line pb-2.5">
              <p className="text-sm font-semibold text-ink" aria-live="polite">
                {results.length} {results.length === 1 ? "matching trip" : "matching trips"}
              </p>
              <button
                type="button"
                onClick={() => setFiltersModalOpen(true)}
                className="text-xs font-semibold text-crimson cursor-pointer"
              >
                {adults}A{children > 0 ? ` · ${children}C` : ""} · {dateSummary}
              </button>
            </div>

            {results.length > 0 ? (
              <ul className="grid grid-cols-1 gap-6">
                {results.map((t, idx) => (
                  <li key={t.slug}>
                    <TripCard
                      trip={t}
                      origin={activeOrigin}
                      priority={idx < 3}
                      liveSeats={
                        liveBySlug ? liveSeatsForTrip(t, liveBySlug, activeOrigin) : undefined
                      }
                      seatsLoading={liveLoading}
                      hrefQuery={buildTripHrefQuery(t)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="oxd-card">
                <div className="oxd-card__surface grid justify-items-start gap-3 border border-dashed border-paper-line p-6">
                  <p className="t-title text-ink">No matching trips found.</p>
                  <p className="text-xs text-ink-muted">
                    Try adjusting your destination, month, or filters.
                  </p>
                  <button type="button" onClick={clearAll} className="btn btn-crimson">
                    Reset search
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          DESKTOP SEARCH EXPERIENCE (>= 768px) — LIGHT EDITORIAL PALETTE
         ═══════════════════════════════════════════════════════════════════════ */}
      <div className="hidden md:block bg-paper-50 text-ink">
        {/* Light Search Header */}
        <section className="surface-paper relative z-20 border-b border-paper-line bg-paper-50 pt-28 pb-10">
          <div className="wrap grid gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-ink-muted">
                <Link href="/" className="hover:text-ink transition-colors">
                  Home
                </Link>
                <span aria-hidden="true">/</span>
                <span className="text-crimson font-semibold">Search</span>
              </nav>

              <Link
                href="/tours/"
                className="text-xs font-medium text-ink-muted hover:text-ink transition-colors"
              >
                Browse all tours →
              </Link>
            </div>

            <div className="grid gap-2">
              <p className="t-meta text-crimson">Trip Search</p>
              <h1 className="font-[family-name:var(--font-display)] text-[clamp(2rem,4vw,3.1rem)] font-extralight leading-[1.08] tracking-[-0.02em] text-ink">
                {selectedDestObj
                  ? `Trips to ${selectedDestObj.city}`
                  : query.trim()
                    ? `Results for “${query.trim()}”`
                    : "Find your next journey"}
              </h1>
              <p className="max-w-2xl text-sm text-ink-muted">
                {adults} {adults === 1 ? "adult" : "adults"}
                {children > 0 ? `, ${children} ${children === 1 ? "child" : "children"}` : ""} ·{" "}
                {dateSummary}
                {tripType && tripType !== "All" ? ` · ${tripType}` : ""}
              </p>
            </div>

            {/* Clean Light Refine Card */}
            <div className="rounded-3xl border border-paper-line bg-paper-0 p-3.5 shadow-sm">
              <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_auto_auto_auto] md:items-center">
                <div ref={desktopSearchBoxRef} className="relative">
                  <label className="relative block">
                    <span className="sr-only">Search destination or keyword</span>
                    <input
                      type="text"
                      role="combobox"
                      autoComplete="off"
                      aria-autocomplete="list"
                      aria-expanded={showSuggestionList}
                      aria-controls="desktop-search-suggestions"
                      value={query}
                      onFocus={() => {
                        if (query.trim().length >= 2) setShowSuggestions(true);
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuery(val);
                        if (destinationSlug) setDestinationSlug("");
                        setHighlightedIdx(-1);
                        setShowSuggestions(val.trim().length >= 2);
                        syncUrl({ q: val, destination: "" });
                      }}
                      onKeyDown={handleInputKeyDown}
                      placeholder="Where to? Type a destination or experience..."
                      className="h-11 w-full rounded-2xl border border-paper-line bg-paper-50/70 pl-10 pr-9 text-sm text-ink placeholder:text-ink-muted outline-none transition-colors focus:border-crimson focus:bg-paper-0"
                    />
                    <Icon
                      name="search"
                      size={16}
                      strokeWidth={2}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-crimson"
                    />
                    {query ? (
                      <button
                        type="button"
                        aria-label="Clear destination query"
                        onClick={() => {
                          setQuery("");
                          setDestinationSlug("");
                          syncUrl({ q: "", destination: "" });
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted hover:text-ink cursor-pointer"
                      >
                        ×
                      </button>
                    ) : null}
                  </label>

                  {showSuggestionList ? (
                    <div
                      id="desktop-search-suggestions"
                      role="listbox"
                      aria-label="Real-time destination suggestions"
                      className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-paper-line bg-paper-0 p-1.5 shadow-xl"
                    >
                      <div className="grid max-h-[180px] gap-0.5 overflow-y-auto">
                        {suggestions.map((item, idx) => {
                          const active = idx === highlightedIdx;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="option"
                              aria-selected={active}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleSelectSuggestion(item)}
                              className={`block w-full truncate rounded-xl px-3 py-1.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                                active ? "bg-crimson/10 text-crimson" : "text-ink hover:bg-paper-100"
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>

                <label className="block">
                  <span className="sr-only">Filter by departure month</span>
                  <select
                    aria-label="Filter by departure month"
                    value={month}
                    onChange={(e) => {
                      const m = e.target.value;
                      setMonth(m);
                      setFromDate("");
                      setToDate("");
                      syncUrl({ month: m, from: "", to: "" });
                    }}
                    className="h-11 w-full rounded-2xl border border-paper-line bg-paper-50/70 px-3.5 text-sm text-ink outline-none focus:border-crimson focus:bg-paper-0 cursor-pointer"
                  >
                    <option value="all">
                      Any departure month
                    </option>
                    {availableMonths.map((ym) => (
                      <option key={ym} value={ym}>
                        {monthLabel(ym)}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="sr-only">Number of adults</span>
                    <select
                      aria-label="Number of adults"
                      value={adults}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setAdults(val);
                        syncUrl({ adults: val });
                      }}
                      className="h-11 w-full rounded-2xl border border-paper-line bg-paper-50/70 px-3 text-sm text-ink outline-none focus:border-crimson focus:bg-paper-0 cursor-pointer"
                    >
                      {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? "adult" : "adults"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="sr-only">Number of children</span>
                    <select
                      aria-label="Number of children"
                      value={children}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setChildren(val);
                        syncUrl({ children: val });
                      }}
                      className="h-11 w-full rounded-2xl border border-paper-line bg-paper-50/70 px-3 text-sm text-ink outline-none focus:border-crimson focus:bg-paper-0 cursor-pointer"
                    >
                      {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n === 0 ? "0 children" : `${n} ${n === 1 ? "child" : "children"}`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => setFiltersModalOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl border border-paper-line bg-paper-50/70 px-4 text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Icon name="filters" size={16} strokeWidth={1.8} />
                  <span>Dates &amp; Filters</span>
                  {activeFilterCount > 0 ? (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-crimson px-1.5 text-[0.625rem] font-bold text-ivory">
                      {activeFilterCount}
                    </span>
                  ) : null}
                </button>

                {hasAnyResettableState ? (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="h-11 rounded-2xl border border-paper-line bg-paper-0 px-4 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Reset
                  </button>
                ) : null}
              </div>

              {/* Trip Type Chips */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-paper-line pt-3">
                {TRIP_TYPE_FILTERS.map((label) => {
                  const active = tripType === label;
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setTripType(label);
                        syncUrl({ type: label });
                      }}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-crimson text-ivory font-semibold"
                          : "border border-paper-line bg-paper-50 text-ink-soft hover:bg-paper-100 hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Desktop Results Section */}
        <section className="surface-paper py-14">
          <div className="wrap grid gap-7">
            {dateOrCapacityFallbackUsed ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-line bg-paper-100/70 px-5 py-3.5 text-sm text-ink">
                <p>
                  No scheduled departures matched{" "}
                  <strong>
                    {dateSummary} · {totalGuests} {totalGuests === 1 ? "guest" : "guests"}
                  </strong>
                  . Showing all upcoming routes for your destination &amp; style.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMonth("all");
                    setFromDate("");
                    setToDate("");
                    setAdults(2);
                    setChildren(0);
                    syncUrl({ month: "all", from: "", to: "", adults: 2, children: 0 });
                  }}
                  className="text-xs font-semibold text-crimson underline underline-offset-4 cursor-pointer"
                >
                  Clear date &amp; capacity filter
                </button>
              </div>
            ) : null}

            {/* Count, Origin Toggle & Sort */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-paper-line pb-5">
              <div className="grid gap-1">
                <p className="t-title text-ink" aria-live="polite">
                  {results.length} {results.length === 1 ? "matching trip" : "matching trips"}
                </p>
                {ready ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <button
                      type="button"
                      onClick={() => setUseOriginFilter((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium transition-colors cursor-pointer ${
                        useOriginFilter
                          ? "border-crimson bg-crimson/5 text-crimson"
                          : "border-paper-line bg-paper-0 text-ink hover:border-ink/40"
                      }`}
                    >
                      {useOriginFilter
                        ? `Departing from ${originName(origin)} ×`
                        : `Filter by ${originName(origin)} departures`}
                    </button>
                    {useOriginFilter ? (
                      <select
                        aria-label="Departure city"
                        value={origin}
                        onChange={(e) => setOrigin(e.target.value as OriginCity)}
                        className="rounded-full border border-paper-line bg-paper-0 px-2.5 py-1 text-xs text-ink"
                      >
                        {ORIGINS.map((o) => (
                          <option key={o.slug} value={o.slug}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    ) : null}
                    {month !== "all" ? (
                      <span className="rounded-full border border-paper-line bg-paper-0 px-3 py-1">
                        {monthShort(month)}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="search-sort" className="t-meta text-ink-muted">
                  Sort
                </label>
                <select
                  id="search-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOrder)}
                  className="h-9 rounded-full border border-paper-line bg-paper-0 px-3.5 text-xs font-semibold text-ink outline-none hover:border-ink/40 focus:border-ink cursor-pointer"
                >
                  <option value="soonest">Next departure</option>
                  <option value="price-asc">Price: Low to high</option>
                  <option value="price-desc">Price: High to low</option>
                  <option value="seats">Fewest seats left</option>
                </select>
              </div>
            </div>

            {results.length > 0 ? (
              <ul className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((t, idx) => (
                  <li key={t.slug}>
                    <TripCard
                      trip={t}
                      origin={activeOrigin}
                      priority={idx < 6}
                      liveSeats={
                        liveBySlug ? liveSeatsForTrip(t, liveBySlug, activeOrigin) : undefined
                      }
                      seatsLoading={liveLoading}
                      hrefQuery={buildTripHrefQuery(t)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="oxd-card">
                <div className="oxd-card__surface grid justify-items-start gap-4 border border-dashed border-paper-line p-8">
                  <p className="t-title-l text-ink">No exact trips matched those filters.</p>
                  <p className="t-body-sm max-w-xl text-ink-muted">
                    Try widening your destination or trip type, or tell our team what dates work for you and we&rsquo;ll plan a route.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={clearAll} className="btn btn-ghost-paper">
                      Show all trips
                    </button>
                    <Link href="/enquire/" className="btn btn-crimson">
                      Request a custom trip
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          SHARED BOTTOM-SHEET FILTERS MODAL (triggered from Filters CTA)
         ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={filtersModalOpen}
        onClose={() => setFiltersModalOpen(false)}
        size="md"
        labelledBy="search-filters-modal-title"
        header={
          <h3 id="search-filters-modal-title" className="t-title text-ink">
            Filters &amp; Dates
          </h3>
        }
        footer={
          <ModalFooter layout="between">
            <button
              type="button"
              onClick={clearAll}
              className="h-11 rounded-full border border-paper-line bg-paper-0 px-5 t-label text-ink-soft hover:bg-paper-100 transition-colors cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileShowAll(true);
                setFiltersModalOpen(false);
                syncUrl({ searched: true });
              }}
              className="h-11 rounded-full bg-crimson px-6 t-label text-ivory hover:bg-crimson-deep transition-colors cursor-pointer"
            >
              Show {results.length} {results.length === 1 ? "trip" : "trips"}
            </button>
          </ModalFooter>
        }
      >
        <div className="grid gap-6">
          {/* Departure Month */}
          <div className="grid gap-2.5">
            <span className="t-label text-ink-muted">Departure month</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="chip chip--paper cursor-pointer"
                aria-pressed={month === "all"}
                onClick={() => {
                  setMonth("all");
                  setFromDate("");
                  setToDate("");
                  syncUrl({ month: "all", from: "", to: "" });
                }}
              >
                Any month
              </button>
              {availableMonths.map((ym) => (
                <button
                  key={ym}
                  type="button"
                  className="chip chip--paper tnum cursor-pointer"
                  aria-pressed={month === ym}
                  onClick={() => {
                    setMonth(ym);
                    setFromDate("");
                    setToDate("");
                    syncUrl({ month: ym, from: "", to: "" });
                  }}
                >
                  {monthShort(ym)}
                </button>
              ))}
            </div>
          </div>

          {/* Exact Date Window */}
          <div className="grid gap-2.5 border-t border-paper-line pt-5">
            <span className="t-label text-ink-muted">Or choose exact dates</span>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-xs text-ink-muted">
                <span>Earliest start</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFromDate(val);
                    setMonth("all");
                    syncUrl({ from: val, month: "all" });
                  }}
                  className="h-10 rounded-xl border border-paper-line bg-paper-0 px-3 text-sm text-ink outline-none focus:border-crimson"
                />
              </label>
              <label className="grid gap-1 text-xs text-ink-muted">
                <span>Latest return</span>
                <input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    setToDate(val);
                    setMonth("all");
                    syncUrl({ to: val, month: "all" });
                  }}
                  className="h-10 rounded-xl border border-paper-line bg-paper-0 px-3 text-sm text-ink outline-none focus:border-crimson"
                />
              </label>
            </div>
          </div>

          {/* Travelers */}
          <div className="grid gap-3 border-t border-paper-line pt-5">
            <span className="t-label text-ink-muted">Travelers</span>
            <div className="grid gap-3 rounded-2xl border border-paper-line bg-paper-0 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">Adults</p>
                  <p className="text-xs text-ink-muted">Ages 13+</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease adults"
                    disabled={adults <= 1}
                    onClick={() => {
                      const val = Math.max(1, adults - 1);
                      setAdults(val);
                      syncUrl({ adults: val });
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full border border-paper-line text-sm font-semibold text-ink disabled:opacity-35 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-sm font-semibold tnum text-ink">
                    {adults}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase adults"
                    disabled={adults >= 12}
                    onClick={() => {
                      const val = Math.min(12, adults + 1);
                      setAdults(val);
                      syncUrl({ adults: val });
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full border border-paper-line text-sm font-semibold text-ink disabled:opacity-35 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="h-px bg-paper-line" />

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">Children</p>
                  <p className="text-xs text-ink-muted">Ages 2–12</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease children"
                    disabled={children <= 0}
                    onClick={() => {
                      const val = Math.max(0, children - 1);
                      setChildren(val);
                      syncUrl({ children: val });
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full border border-paper-line text-sm font-semibold text-ink disabled:opacity-35 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-sm font-semibold tnum text-ink">
                    {children}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase children"
                    disabled={children >= 8}
                    onClick={() => {
                      const val = Math.min(8, children + 1);
                      setChildren(val);
                      syncUrl({ children: val });
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full border border-paper-line text-sm font-semibold text-ink disabled:opacity-35 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Trip Type */}
          <div className="grid gap-2.5 border-t border-paper-line pt-5">
            <span className="t-label text-ink-muted">Trip style</span>
            <div className="flex flex-wrap gap-2">
              {TRIP_TYPE_FILTERS.map((label) => (
                <button
                  key={label}
                  type="button"
                  className="chip chip--paper cursor-pointer"
                  aria-pressed={tripType === label}
                  onClick={() => {
                    setTripType(label);
                    syncUrl({ type: label });
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Departing From */}
          <div className="grid gap-2.5 border-t border-paper-line pt-5">
            <span className="t-label text-ink-muted">Leaving from</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="chip chip--paper cursor-pointer"
                aria-pressed={!useOriginFilter}
                onClick={() => setUseOriginFilter(false)}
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
                    setUseOriginFilter(true);
                  }}
                >
                  {o.name}
                </button>
              ))}
            </div>
          </div>

          {/* Sort */}
          <div className="grid gap-2.5 border-t border-paper-line pt-5">
            <span className="t-label text-ink-muted">Sort order</span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["soonest", "Next departure"],
                  ["price-asc", "Price: Low to high"],
                  ["price-desc", "Price: High to low"],
                  ["seats", "Fewest seats left"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className="chip chip--paper cursor-pointer"
                  aria-pressed={sortBy === val}
                  onClick={() => setSortBy(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
