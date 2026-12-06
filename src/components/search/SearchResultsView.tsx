"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TripCard } from "@/components/trip/TripCard";
import { useOrigin } from "@/components/origin/OriginContext";
import { DESTINATIONS, getDestination } from "@/data/destinations";
import { ORIGINS, originName } from "@/data/origins";
import {
  allDepartureMonths,
  departsFrom,
  departureMonths,
  isOwnWay,
  nextDeparture,
  priceFrom,
} from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";
import { monthLabel, monthShort, shortDate } from "@/lib/format";
import { getSearchSuggestions, type SearchSuggestion } from "@/lib/search-suggestions";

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

export function SearchResultsView({
  trips,
  initial,
}: {
  trips: Trip[];
  initial: InitialSearchParams;
}) {
  const router = useRouter();
  const { origin, setOrigin, ready } = useOrigin();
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
  const [mobileSubmitted, setMobileSubmitted] = useState(
    Boolean(
      initial.searched ||
        initial.q ||
        initial.destination ||
        initial.month ||
        initial.from ||
        initial.type
    )
  );
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => getSearchSuggestions(query, 5), [query]);
  const showSuggestionList = showSuggestions && query.trim().length >= 2 && suggestions.length > 0;

  useEffect(() => {
    if (!showSuggestions) return;
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [showSuggestions]);

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    const slug = item.kind === "destination" && item.destinationSlug ? item.destinationSlug : "";
    setQuery(item.queryText);
    setDestinationSlug(slug);
    setShowSuggestions(false);
    setHighlightedIdx(-1);
    syncUrl({ q: item.queryText, destination: slug });
  };

  const availableMonths = useMemo(() => allDepartureMonths(), []);
  const activeOrigin: OriginCity | undefined = ready && useOriginFilter ? origin : undefined;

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
    const isSearched = next.searched !== undefined ? next.searched : mobileSubmitted;

    if (nextDest) params.set("destination", nextDest);
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextMonth && nextMonth !== "all") params.set("month", nextMonth);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    if (nextType && nextType !== "All") params.set("type", nextType);
    if (isSearched) params.set("searched", "1");
    params.set("adults", String(nextAdults));
    if (nextChildren > 0) params.set("children", String(nextChildren));
    params.set("guests", String(nextAdults + nextChildren));

    const qs = params.toString();
    router.replace(qs ? `/search/?${qs}` : "/search/", { scroll: false });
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

  const exactDateMatches = useMemo(() => {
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
      return true;
    });
  }, [baseMatches, month, fromDate, toDate]);

  // If date filter yields zero results while matching destination/type exist, show closest departures with notice
  const dateFallbackUsed =
    exactDateMatches.length === 0 &&
    baseMatches.length > 0 &&
    (month !== "all" || Boolean(fromDate));

  const results = useMemo(() => {
    const source = dateFallbackUsed ? baseMatches : exactDateMatches;
    return [...source].sort((a, b) => {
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
  }, [dateFallbackUsed, baseMatches, exactDateMatches, activeOrigin, sortBy]);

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
    });
    router.replace("/search/", { scroll: false });
  };

  const hasActiveFilters = Boolean(
    query.trim() ||
      destinationSlug ||
      month !== "all" ||
      fromDate ||
      (tripType && tripType !== "All") ||
      useOriginFilter
  );

  return (
    <>
      {/* Dark Hero Header Banner / Mobile Airbnb-style Search Interface */}
      <section
        className={`surface-night relative z-20 isolate overflow-x-clip bg-night-900 pt-24 pb-12 sm:pt-28 sm:pb-14 ${
          !mobileSubmitted ? "min-h-[100svh] md:min-h-0 flex flex-col justify-start md:block" : ""
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(196,39,70,0.14),transparent_55%)]"
        />
        <div className="wrap grid gap-6">
          <div
            className={`flex-wrap items-center justify-between gap-3 ${
              !mobileSubmitted ? "hidden md:flex" : "flex"
            }`}
          >
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-ivory-muted">
              <Link href="/" className="hover:text-ivory transition-colors">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-champagne font-medium">Search</span>
            </nav>

            <Link
              href="/tours/"
              className="text-xs font-medium text-ivory-muted hover:text-ivory transition-colors"
            >
              Browse all tours →
            </Link>
          </div>

          <div className={!mobileSubmitted ? "hidden md:grid gap-2" : "grid gap-2"}>
            <p className="t-meta text-champagne">Trip Search</p>
            <h1 className="font-[family-name:var(--font-display)] text-[clamp(2rem,4vw,3.1rem)] font-extralight leading-[1.08] tracking-[-0.02em] text-ivory">
              {selectedDestObj
                ? `Trips to ${selectedDestObj.city}`
                : query.trim()
                  ? `Results for “${query.trim()}”`
                  : "Find your next journey"}
            </h1>
            <p className="max-w-2xl text-sm text-ivory-muted">
              {adults} {adults === 1 ? "adult" : "adults"}
              {children > 0 ? `, ${children} ${children === 1 ? "child" : "children"}` : ""} ·{" "}
              {dateSummary}
              {tripType && tripType !== "All" ? ` · ${tripType}` : ""}
            </p>
          </div>

          {/* Mobile minimal back/clear row when in pure search-entry mode */}
          {!mobileSubmitted ? (
            <div className="flex items-center justify-between md:hidden">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ivory-muted hover:text-ivory"
              >
                <span aria-hidden="true">←</span>
                <span>Back</span>
              </Link>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs font-medium text-champagne underline underline-offset-4 cursor-pointer"
                >
                  Clear all
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Glassmorphism Quick-Refine Strip */}
          <div className="rounded-[20px] border border-ivory/15 bg-night-800/80 p-3 backdrop-blur-xl shadow-[0_20px_50px_rgba(39,38,45,0.45)]">
            <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_auto_auto] md:items-center">
              <div ref={searchBoxRef} className="relative">
                <label className="relative block">
                  <span className="sr-only">Search destination or keyword</span>
                  <input
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    aria-autocomplete="list"
                    aria-expanded={showSuggestionList}
                    aria-controls="search-page-suggestions"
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
                    onKeyDown={(e) => {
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
                    }}
                    placeholder="Where to? Type a destination or experience..."
                    className="h-11 w-full rounded-[12px] border border-ivory/15 bg-night-900/50 pl-10 pr-9 text-sm text-ivory placeholder:text-ivory-muted/75 outline-none focus:border-champagne"
                  />
                  <svg
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-champagne"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.1}
                  >
                    <circle cx="11" cy="11" r="7.5" />
                    <path d="m20 20-3.8-3.8" />
                  </svg>
                  {query ? (
                    <button
                      type="button"
                      aria-label="Clear destination query"
                      onClick={() => {
                        setQuery("");
                        setDestinationSlug("");
                        syncUrl({ q: "", destination: "" });
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ivory-muted hover:text-ivory cursor-pointer"
                    >
                      ×
                    </button>
                  ) : null}
                </label>

                {showSuggestionList ? (
                  <div
                    id="search-page-suggestions"
                    role="listbox"
                    aria-label="Real-time destination suggestions"
                    className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-xl border border-ivory/15 bg-night-900/95 p-1.5 shadow-[0_18px_40px_rgba(39,38,45,0.68)] backdrop-blur-2xl"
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
                            className={`block w-full truncate rounded-lg px-3 py-1.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                              active ? "bg-crimson/25 text-ivory" : "text-ivory hover:bg-ivory/[0.07]"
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
                  className="h-11 w-full rounded-[12px] border border-ivory/15 bg-night-900/50 px-3.5 text-sm text-ivory outline-none focus:border-champagne cursor-pointer"
                >
                  <option value="all" className="bg-night-900 text-ivory">
                    Any departure month
                  </option>
                  {availableMonths.map((ym) => (
                    <option key={ym} value={ym} className="bg-night-900 text-ivory">
                      {monthLabel(ym)}
                    </option>
                  ))}
                </select>
              </label>

              {/* Travelers selector */}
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
                    className="h-11 w-full rounded-[12px] border border-ivory/15 bg-night-900/50 px-3 text-sm text-ivory outline-none focus:border-champagne cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n} className="bg-night-900 text-ivory">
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
                    className="h-11 w-full rounded-[12px] border border-ivory/15 bg-night-900/50 px-3 text-sm text-ivory outline-none focus:border-champagne cursor-pointer"
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n} className="bg-night-900 text-ivory">
                        {n === 0 ? "0 children" : `${n} ${n === 1 ? "child" : "children"}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearAll}
                  className={`h-11 rounded-[12px] border border-ivory/20 px-4 text-xs font-semibold text-ivory hover:border-champagne hover:text-champagne transition-colors cursor-pointer whitespace-nowrap ${
                    !mobileSubmitted ? "hidden md:inline-flex md:items-center md:justify-center" : ""
                  }`}
                >
                  Reset filters
                </button>
              ) : null}
            </div>

            {/* Trip Type Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-ivory/10 pt-3">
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
                        : "border border-ivory/15 bg-night-900/35 text-ivory-muted hover:bg-ivory/[0.08] hover:text-ivory"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Mobile Search Submit CTA when in pure search-entry mode */}
            {!mobileSubmitted ? (
              <div className="mt-4 pt-3 border-t border-ivory/10 md:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setMobileSubmitted(true);
                    setShowSuggestions(false);
                    syncUrl({ searched: true });
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-crimson py-3.5 text-sm font-semibold text-ivory transition-colors hover:bg-crimson-deep cursor-pointer"
                >
                  <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7.5" />
                    <path d="m20 20-3.8-3.8" />
                  </svg>
                  <span>Search trips</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Results Section — hidden on mobile until search is submitted */}
      <section className={`surface-paper py-12 sm:py-16 ${!mobileSubmitted ? "hidden md:block" : ""}`}>
        <div className="wrap grid gap-7">
          {dateFallbackUsed ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-line bg-paper-100/70 px-5 py-3.5 text-sm text-ink">
              <p>
                No scheduled departures fall on <strong>{dateSummary}</strong>. Showing all upcoming dates matching your destination &amp; style.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMonth("all");
                  setFromDate("");
                  setToDate("");
                  syncUrl({ month: "all", from: "", to: "" });
                }}
                className="text-xs font-semibold text-crimson underline underline-offset-4 cursor-pointer"
              >
                Clear date filter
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

          {/* Results Grid */}
          {results.length > 0 ? (
            <ul className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((t, idx) => (
                <li key={t.slug}>
                  <TripCard trip={t} origin={activeOrigin} priority={idx < 6} />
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
    </>
  );
}
