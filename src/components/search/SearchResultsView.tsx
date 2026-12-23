"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TripCard } from "@/components/trip/TripCard";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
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
  upcomingDepartures,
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
}

type SortOrder = "soonest" | "price-asc" | "price-desc" | "seats";

/** The value is what shared links carry; the label is what people read. */
const TRIP_TYPE_FILTERS = [
  ["All", "Every trip"],
  ["Guided Group Tour", "Tours"],
  ["Stay-led Vacation", "Vacations"],
  ["Adventure & Frontier", "Adventure"],
  ["Culture & Heritage", "Culture"],
] as const;

const SORTS = [
  ["soonest", "Soonest"],
  ["price-asc", "Lowest price"],
  ["price-desc", "Highest price"],
  ["seats", "Filling up"],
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
  const { liveBySlug } = useLivePackages(450);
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
  }, [searchParams, searchParamsString]);

  const searchBoxRef = useRef<HTMLDivElement>(null);

  const totalGuests = adults + children;
  const availableMonths = useMemo(() => allDepartureMonths(), []);
  const activeOrigin: OriginCity | undefined = ready && useOriginFilter ? origin : undefined;

  const suggestions = useMemo(() => getSearchSuggestions(query, 5), [query]);
  const showSuggestionList =
    showSuggestions && query.trim().length >= 2 && suggestions.length > 0;

  useEffect(() => {
    if (!showSuggestions) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!searchBoxRef.current?.contains(e.target as Node)) setShowSuggestions(false);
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

    if (nextDest) params.set("destination", nextDest);
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextMonth && nextMonth !== "all") params.set("month", nextMonth);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    if (nextType && nextType !== "All") params.set("type", nextType);
    if (nextAdults !== 2 || nextChildren > 0 || nextQ.trim() || nextDest) {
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

  const selectedDestObj = useMemo(
    () => DESTINATIONS.find((d) => d.slug === destinationSlug) ?? null,
    [destinationSlug]
  );

  const dateSummary = useMemo(() => {
    if (fromDate && toDate) return `${shortDate(fromDate)} to ${shortDate(toDate)}`;
    if (fromDate) return `From ${shortDate(fromDate)}`;
    if (toDate) return `Back by ${shortDate(toDate)}`;
    if (month !== "all") return monthLabel(month);
    return "";
  }, [fromDate, toDate, month]);

  const activeFilterCount =
    (month !== "all" ? 1 : 0) +
    (fromDate ? 1 : 0) +
    (adults !== 2 || children > 0 ? 1 : 0) +
    (useOriginFilter ? 1 : 0);

  const anythingPicked = Boolean(
    query.trim() ||
      destinationSlug ||
      month !== "all" ||
      fromDate ||
      (tripType && tripType !== "All") ||
      useOriginFilter ||
      adults !== 2 ||
      children > 0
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
      ? upcomingDepartures(t, activeOrigin).find((d) => d.start.startsWith(month))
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

  // Older shared links can carry "Leisure", which always meant every trip.
  const activeType = !tripType || tripType === "Leisure" ? "All" : tripType;
  const party = `${totalGuests} ${totalGuests === 1 ? "person" : "people"}`;
  const picked: { key: "dates" | "people" | "from"; label: string }[] = [];
  if (dateSummary) picked.push({ key: "dates", label: dateSummary });
  if (adults !== 2 || children > 0) picked.push({ key: "people", label: party });
  if (useOriginFilter && ready) picked.push({ key: "from", label: `From ${originName(origin)}` });

  const clearPicked = (key: (typeof picked)[number]["key"]) => {
    if (key === "dates") {
      setMonth("all");
      setFromDate("");
      setToDate("");
      syncUrl({ month: "all", from: "", to: "" });
    } else if (key === "people") {
      setAdults(2);
      setChildren(0);
      syncUrl({ adults: 2, children: 0 });
    } else {
      setUseOriginFilter(false);
    }
  };

  const title = selectedDestObj ? `Trips to ${selectedDestObj.city}` : query.trim() ? `Trips for “${query.trim()}”` : "Where to next?";

  return (
    <>
      <div className="min-h-[100svh] bg-paper-0 pb-20 text-ink">
        <div className="wrap grid gap-6 px-5 pt-3 md:gap-8 md:px-8 md:pt-28 xl:px-14">
          <div>
            {/* Phones have no site header here, so the way back sits on the page. */}
            <Link href="/" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 pr-3 text-base font-semibold md:hidden">
              <HouseIcon name="arrowLeft" size={20} />
              Home
            </Link>
            <h1 className="mt-1 text-[clamp(1.875rem,8vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.032em] text-balance md:mt-0 lg:text-[3.25rem]">{title}</h1>
          </div>

          <div className="grid gap-3">
            <div className="grid gap-3 md:flex md:items-center">
              <div ref={searchBoxRef} className="relative min-w-0 flex-1 md:max-w-xl">
                <HouseIcon name="search" size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-ink-muted" />
                <input
                  type="search"
                  role="combobox"
                  autoComplete="off"
                  aria-label="Search trips"
                  aria-autocomplete="list"
                  aria-expanded={showSuggestionList}
                  aria-controls="search-suggestions"
                  aria-activedescendant={showSuggestionList && highlightedIdx >= 0 ? `search-suggestion-${highlightedIdx}` : undefined}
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
                  placeholder="A place, or a kind of trip"
                  className="h-13 w-full rounded-full bg-paper-100 pl-[3.25rem] pr-20 text-base text-ink placeholder:text-ink-muted outline-none transition-shadow focus:shadow-[inset_0_0_0_2px_var(--color-ink)] [&::-webkit-search-cancel-button]:hidden"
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
                    className="absolute right-1.5 top-1 bottom-1 cursor-pointer rounded-full px-3.5 text-[0.9375rem] font-semibold text-ink hover:bg-paper-line"
                  >
                    Clear
                  </button>
                ) : null}
                {showSuggestionList ? (
                  <ul id="search-suggestions" role="listbox" aria-label="Suggestions" className="absolute inset-x-0 top-[calc(100%+8px)] z-30 max-h-72 overflow-y-auto rounded-[1.5rem] bg-paper-0 p-2 shadow-[0_18px_50px_-12px_rgb(39_38_45/0.28)]">
                    {suggestions.map((item, idx) => (
                      <li
                        key={item.id}
                        id={`search-suggestion-${idx}`}
                        role="option"
                        aria-selected={idx === highlightedIdx}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelectSuggestion(item)}
                        className={`flex min-h-12 cursor-pointer items-center truncate rounded-2xl px-4 text-base ${idx === highlightedIdx ? "bg-paper-100 font-semibold" : "hover:bg-paper-100"}`}
                      >
                        {item.label}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              <div className="flex items-center gap-2.5 md:ml-auto">
                <button
                  type="button"
                  onClick={() => setFiltersModalOpen(true)}
                  className={`inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-base font-semibold transition-colors md:flex-none ${activeFilterCount > 0 ? "bg-ink text-ivory" : "bg-paper-100 text-ink hover:bg-paper-line"}`}
                >
                  <Icon name="filters" size={18} strokeWidth={2} />
                  {activeFilterCount > 0 ? `Filters, ${activeFilterCount} on` : "Filters"}
                </button>
                <div className="relative flex-1 md:flex-none">
                  <select
                    aria-label="Sort trips"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOrder)}
                    className="h-12 w-full cursor-pointer appearance-none rounded-full bg-paper-100 pl-5 pr-10 text-base font-semibold text-ink outline-none transition-colors hover:bg-paper-line focus-visible:shadow-[inset_0_0_0_2px_var(--color-ink)]"
                  >
                    {SORTS.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <HouseIcon name="chevronDown" size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            <div role="group" aria-label="Kind of trip" className="no-scrollbar -mx-5 flex gap-1 overflow-x-auto px-5 md:mx-0 md:px-0">
              {TRIP_TYPE_FILTERS.map(([value, label]) => {
                const active = activeType === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setTripType(value);
                      syncUrl({ type: value });
                    }}
                    className={`min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-[0.9375rem] font-semibold transition-colors ${active ? "bg-sky-soft text-ink" : "text-ink-soft hover:text-ink"}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex min-h-11 flex-wrap items-center gap-2.5">
            <p className="mr-2 text-base font-semibold" aria-live="polite">
              {results.length} {results.length === 1 ? "trip" : "trips"}
            </p>
            {picked.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => clearPicked(f.key)}
                aria-label={`Remove filter: ${f.label}`}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-sky-soft pl-4 pr-3 text-[0.9375rem] font-semibold"
              >
                {f.label}
                <HouseIcon name="close" size={16} />
              </button>
            ))}
            {anythingPicked ? (
              <button type="button" onClick={clearAll} className="min-h-11 cursor-pointer px-2 text-[0.9375rem] font-semibold text-crimson underline-offset-4 hover:underline">
                Clear all
              </button>
            ) : null}
          </div>

          {dateOrCapacityFallbackUsed ? (
            <p className="-mt-2 max-w-[60ch] text-base text-ink-soft">
              No date fits {[dateSummary, party].filter(Boolean).join(" for ")}, so here is every trip that matches the rest.
            </p>
          ) : null}

          {results.length > 0 ? (
            <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-14">
              {results.map((t, idx) => (
                <li key={t.slug}>
                  <TripCard trip={t} origin={activeOrigin} priority={idx < 3} hrefQuery={buildTripHrefQuery(t)} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid justify-items-start gap-3 rounded-[32px] bg-honey-soft px-6 py-9 lg:px-10 lg:py-12">
              <p className="h-section">Nothing matches that yet.</p>
              <p className="max-w-[48ch] text-base text-ink-soft lg:text-lg">Clear what you picked to see every trip, or tell us where you want to go.</p>
              <div className="mt-2 flex flex-wrap gap-2.5">
                <button type="button" onClick={clearAll} className="btn btn-crimson">Show every trip</button>
                <Link href="/enquire/" className="btn btn-ghost-paper">Tell us where</Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={filtersModalOpen}
        onClose={() => setFiltersModalOpen(false)}
        size="md"
        labelledBy="search-filters-modal-title"
        header={
          <h3 id="search-filters-modal-title" className="text-xl font-bold tracking-[-0.02em] text-ink">
            Filters
          </h3>
        }
        footer={
          <ModalFooter layout="between">
            <button
              type="button"
              onClick={clearAll}
              className="min-h-12 cursor-pointer rounded-full px-5 text-base font-semibold text-ink transition-colors hover:bg-paper-100"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => {
                setFiltersModalOpen(false);
              }}
              className="min-h-12 cursor-pointer rounded-full bg-crimson px-7 text-base font-semibold text-white transition-colors hover:bg-crimson-deep"
            >
              Show {results.length} {results.length === 1 ? "trip" : "trips"}
            </button>
          </ModalFooter>
        }
      >
        <div className="grid gap-6">
          {/* Departure Month */}
          <div className="grid gap-2.5">
            <span className="text-base font-semibold text-ink">Month</span>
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
          <div className="grid gap-2.5">
            <span className="text-base font-semibold text-ink">Or exact dates</span>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 text-[0.9375rem] text-ink-soft">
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
                  className="h-12 w-full min-w-0 rounded-2xl border border-paper-line bg-paper-0 px-3 text-base text-ink outline-none focus:border-ink"
                />
              </label>
              <label className="grid gap-1.5 text-[0.9375rem] text-ink-soft">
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
                  className="h-12 w-full min-w-0 rounded-2xl border border-paper-line bg-paper-0 px-3 text-base text-ink outline-none focus:border-ink"
                />
              </label>
            </div>
          </div>

          {/* Travelers */}
          <div className="grid gap-3">
            <span className="text-base font-semibold text-ink">People</span>
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base text-ink">Adults</p>
                  <p className="text-[0.9375rem] text-ink-muted">13 and over</p>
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
                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-paper-100 text-ink transition-colors hover:bg-paper-line disabled:cursor-default disabled:opacity-40"
                  >
                    <HouseIcon name="minus" size={18} />
                  </button>
                  <span className="w-6 text-center text-base font-semibold tnum text-ink">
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
                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-paper-100 text-ink transition-colors hover:bg-paper-line disabled:cursor-default disabled:opacity-40"
                  >
                    <HouseIcon name="plus" size={18} />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base text-ink">Children</p>
                  <p className="text-[0.9375rem] text-ink-muted">Ages 2 to 12</p>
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
                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-paper-100 text-ink transition-colors hover:bg-paper-line disabled:cursor-default disabled:opacity-40"
                  >
                    <HouseIcon name="minus" size={18} />
                  </button>
                  <span className="w-6 text-center text-base font-semibold tnum text-ink">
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
                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-paper-100 text-ink transition-colors hover:bg-paper-line disabled:cursor-default disabled:opacity-40"
                  >
                    <HouseIcon name="plus" size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Departing From */}
          <div className="grid gap-2.5">
            <span className="text-base font-semibold text-ink">Leaving from</span>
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

        </div>
      </Modal>
    </>
  );
}
