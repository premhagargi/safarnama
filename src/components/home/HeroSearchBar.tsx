"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { allDepartureMonths } from "@/data/queries";
import { monthLabel, shortDate } from "@/lib/format";
import { getSearchSuggestions, type SearchSuggestion } from "@/lib/search-suggestions";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import styles from "./HeroSearchBar.module.css";

type ActiveField = "destination" | "dates" | "travelers" | "tripType" | null;

interface TripTypeOption {
  id: string;
  label: string;
  subtitle: string;
}

const TRIP_TYPE_OPTIONS: TripTypeOption[] = [
  {
    id: "leisure",
    label: "Leisure",
    subtitle: "Unhurried journeys, scenic stays & local culture",
  },
  {
    id: "tour",
    label: "Guided Group Tour",
    subtitle: "Hosted fixed-date tours · 20 travellers at most",
  },
  {
    id: "vacation",
    label: "Stay-led Vacation",
    subtitle: "One remarkable base, at your own pace",
  },
  {
    id: "adventure",
    label: "Adventure & Frontier",
    subtitle: "High passes, trails & off-grid landscapes",
  },
  {
    id: "heritage",
    label: "Culture & Heritage",
    subtitle: "Historic forts, river ghats & craft trails",
  },
];

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function buildMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const offset = (firstDay + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(d);
  }
  return cells;
}

function formatTravelers(adults: number, children: number): string {
  const adultPart = `${adults} ${adults === 1 ? "adult" : "adults"}`;
  if (children <= 0) return adultPart;
  const childPart = `${children} ${children === 1 ? "child" : "children"}`;
  return `${adultPart}, ${childPart}`;
}

function MobileSearchBarContent() {
  const { pending } = useLinkStatus();
  return (
    <>
      <span aria-hidden="true" className={styles.mobileBarIcon}>
        <Icon name="search" size={17} strokeWidth={2} />
      </span>
      <span className={styles.mobileBarText}>
        {pending ? "Opening search…" : "Search destinations & dates…"}
      </span>
      <span aria-hidden="true" className={styles.mobileBarCta}>
        {pending ? <Spinner size={16} /> : <Icon name="arrow" size={16} strokeWidth={2.2} />}
      </span>
    </>
  );
}

export function HeroSearchBar() {
  const router = useRouter();
  const [isSearching, startNavigation] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const destInputRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Record<Exclude<ActiveField, null | "destination">, HTMLDivElement | null>>({
    dates: null,
    travelers: null,
    tripType: null,
  });

  const [activeField, setActiveField] = useState<ActiveField>(null);

  // Destination typing + real-time autocomplete state
  const [destinationQuery, setDestinationQuery] = useState<string>("");
  const [destinationSlug, setDestinationSlug] = useState<string>("");
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);

  // Dates, travelers, and trip type state
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [adults, setAdults] = useState<number>(2);
  const [children, setChildren] = useState<number>(0);
  const [tripType, setTripType] = useState<string>("Leisure");

  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const departureMonths = useMemo(() => allDepartureMonths(), []);

  const suggestions = useMemo(
    () => getSearchSuggestions(destinationQuery, 5),
    [destinationQuery]
  );
  const showDestinationList = activeField === "destination" && destinationQuery.trim().length >= 2;

  const dateDisplay = useMemo(() => {
    if (startDate && endDate) {
      return `${shortDate(startDate)} – ${shortDate(endDate)}`;
    }
    if (startDate) {
      return `From ${shortDate(startDate)}`;
    }
    if (selectedMonth) {
      return monthLabel(selectedMonth);
    }
    return "";
  }, [startDate, endDate, selectedMonth]);

  const travelersDisplay = useMemo(
    () => formatTravelers(adults, children),
    [adults, children]
  );

  const calendarCells = useMemo(
    () => buildMonthGrid(viewDate.year, viewDate.month),
    [viewDate.year, viewDate.month]
  );

  const calendarTitle = useMemo(() => {
    const ym = `${viewDate.year}-${String(viewDate.month + 1).padStart(2, "0")}`;
    return monthLabel(ym);
  }, [viewDate.year, viewDate.month]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!activeField) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current && !containerRef.current.contains(target)) {
        setActiveField(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        const prev = activeField;
        setActiveField(null);
        setHighlightedIdx(-1);
        if (prev === "destination") {
          destInputRef.current?.focus();
        } else if (prev) {
          fieldRefs.current[prev]?.focus();
        }
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeField]);

  // Focus dialog popovers (dates/travelers/tripType), but keep typing focus inside destination input
  useEffect(() => {
    if (activeField && activeField !== "destination" && popoverRef.current) {
      popoverRef.current.focus();
    }
  }, [activeField]);

  const toggleField = (field: Exclude<ActiveField, null | "destination">) => {
    setActiveField((prev) => (prev === field ? null : field));
  };

  const handleFieldKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    field: Exclude<ActiveField, null | "destination">
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleField(field);
    }
  };

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    setDestinationQuery(item.queryText);
    setDestinationSlug(item.kind === "destination" && item.destinationSlug ? item.destinationSlug : "");
    setHighlightedIdx(-1);
    setActiveField(null);
  };

  const handleDestinationKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveField("destination");
      setHighlightedIdx((prev) => (suggestions.length ? (prev + 1) % suggestions.length : -1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveField("destination");
      setHighlightedIdx((prev) =>
        suggestions.length ? (prev <= 0 ? suggestions.length - 1 : prev - 1) : -1
      );
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (showDestinationList && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
        handleSelectSuggestion(suggestions[highlightedIdx]);
      } else {
        handleSearch();
      }
    }
  };

  const handleCalendarDayClick = (day: number) => {
    const iso = toIsoDate(viewDate.year, viewDate.month, day);
    setSelectedMonth("");
    if (!startDate || (startDate && endDate)) {
      setStartDate(iso);
      setEndDate("");
      return;
    }
    if (iso < startDate) {
      setEndDate(startDate);
      setStartDate(iso);
    } else if (iso === startDate) {
      setEndDate("");
    } else {
      setEndDate(iso);
    }
  };

  const shiftCalendarMonth = (delta: number) => {
    setViewDate((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const searchHref = useMemo(() => {
    const params = new URLSearchParams();

    if (destinationSlug) {
      params.set("destination", destinationSlug);
    }
    if (destinationQuery.trim()) {
      params.set("q", destinationQuery.trim());
    }

    const monthParam = selectedMonth || (startDate ? startDate.slice(0, 7) : "");
    if (monthParam) {
      params.set("month", monthParam);
    }
    if (startDate) {
      params.set("from", startDate);
    }
    if (endDate) {
      params.set("to", endDate);
    }

    params.set("adults", String(adults));
    if (children > 0) {
      params.set("children", String(children));
    }
    params.set("guests", String(adults + children));
    params.set("type", tripType);

    const qs = params.toString();
    return qs ? `/search/?${qs}` : "/search/";
  }, [destinationSlug, destinationQuery, selectedMonth, startDate, endDate, adults, children, tripType]);

  // Eagerly warm the /search/ static shell & JS bundle on mount, and warm exact query route on changes
  useEffect(() => {
    router.prefetch("/search/");
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      router.prefetch(searchHref);
    }, 120);
    return () => clearTimeout(timer);
  }, [router, searchHref]);

  const handleSearch = () => {
    setActiveField(null);
    startNavigation(() => {
      router.push(searchHref);
    });
  };

  const popoverPositionStyle: React.CSSProperties = useMemo(() => {
    if (activeField === "destination") return { left: 0 };
    if (activeField === "dates") return { left: "20%" };
    if (activeField === "travelers") return { right: "18%" };
    if (activeField === "tripType") return { right: 0 };
    return { left: 0 };
  }, [activeField]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  return (
    <div
      ref={containerRef}
      role="search"
      aria-label="Search travel bookings"
      className={styles.searchCard}
    >
      {/* Compact Real-Time Destination Suggestions (min 2 chars, names only) */}
      {showDestinationList && suggestions.length > 0 ? (
        <div
          id="hero-destination-listbox"
          role="listbox"
          aria-label="Destination and trip suggestions"
          className={styles.suggestionsBox}
        >
          <div className="grid max-h-[180px] gap-0.5 overflow-y-auto">
            {suggestions.map((item, idx) => {
              const isHighlighted = idx === highlightedIdx;
              const isSelected =
                (item.destinationSlug && item.destinationSlug === destinationSlug && item.kind === "destination") ||
                item.queryText.toLowerCase() === destinationQuery.trim().toLowerCase();
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={Boolean(isSelected)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectSuggestion(item)}
                  className={`${styles.suggestionItem} ${
                    isHighlighted || isSelected ? styles.suggestionItemActive : ""
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {activeField && activeField !== "destination" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-label={
            activeField === "dates"
              ? "Select travel dates"
              : activeField === "travelers"
                ? "Select number of travelers"
                : "Select trip type"
          }
          tabIndex={-1}
          style={popoverPositionStyle}
          className={`${styles.popover} ${activeField === "dates" ? styles.popoverWide : ""} outline-none`}
        >
          {activeField === "dates" ? (
            <div className="grid gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-ivory-muted">
                    Flexible or Fixed
                  </p>
                  <p className="text-sm font-semibold text-ivory">Pick your travel dates</p>
                </div>
                <div className="flex items-center gap-2">
                  {startDate || selectedMonth ? (
                    <button
                      type="button"
                      onClick={() => {
                        setStartDate("");
                        setEndDate("");
                        setSelectedMonth("");
                      }}
                      className="text-xs font-medium text-champagne hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label="Close date picker"
                    onClick={() => {
                      setActiveField(null);
                      fieldRefs.current.dates?.focus();
                    }}
                    className={styles.popoverClose}
                  >
                    ×
                  </button>
                </div>
              </div>

              {departureMonths.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {departureMonths.slice(0, 6).map((ym) => {
                    const active = selectedMonth === ym && !startDate;
                    return (
                      <button
                        key={ym}
                        type="button"
                        onClick={() => {
                          setStartDate("");
                          setEndDate("");
                          setSelectedMonth(active ? "" : ym);
                          setActiveField(null);
                          fieldRefs.current.dates?.focus();
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "border-champagne bg-crimson/25 text-ivory"
                            : "border-ivory/15 bg-ivory/[0.04] text-ivory-muted hover:bg-ivory/[0.1] hover:text-ivory"
                        }`}
                      >
                        {monthLabel(ym)}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className="rounded-xl border border-ivory/12 bg-ivory/[0.03] p-3">
                <div className="mb-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => shiftCalendarMonth(-1)}
                    className={styles.popoverClose}
                  >
                    ‹
                  </button>
                  <span className="text-xs font-semibold tracking-wide text-ivory">
                    {calendarTitle}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => shiftCalendarMonth(1)}
                    className={styles.popoverClose}
                  >
                    ›
                  </button>
                </div>

                <div className="mb-1 grid grid-cols-7 gap-1 text-center">
                  {WEEKDAYS.map((wd) => (
                    <span key={wd} className="text-[0.65rem] font-semibold text-ivory-muted">
                      {wd}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((day, idx) => {
                    if (day === null) {
                      return <span key={`empty-${idx}`} aria-hidden="true" />;
                    }
                    const iso = toIsoDate(viewDate.year, viewDate.month, day);
                    const isPast = iso < todayIso;
                    const isSelected = iso === startDate || iso === endDate;
                    const isInRange = Boolean(
                      startDate && endDate && iso > startDate && iso < endDate
                    );

                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={isPast}
                        onClick={() => handleCalendarDayClick(day)}
                        aria-label={iso}
                        aria-pressed={isSelected}
                        className={`${styles.calendarDay} ${
                          isSelected
                            ? styles.calendarDaySelected
                            : isInRange
                              ? styles.calendarDayInRange
                              : ""
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-xs text-ivory-muted">
                  {dateDisplay ? dateDisplay : "Any upcoming departure"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveField(null);
                    fieldRefs.current.dates?.focus();
                  }}
                  className={styles.popoverApplyBtn}
                >
                  Done
                </button>
              </div>
            </div>
          ) : null}

          {activeField === "travelers" ? (
            <div className="grid gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-ivory-muted">
                    Party Size
                  </p>
                  <p className="text-sm font-semibold text-ivory">Who is travelling?</p>
                </div>
                <button
                  type="button"
                  aria-label="Close travelers picker"
                  onClick={() => {
                    setActiveField(null);
                    fieldRefs.current.travelers?.focus();
                  }}
                  className={styles.popoverClose}
                >
                  ×
                </button>
              </div>

              <div className="grid gap-3 rounded-xl border border-ivory/12 bg-ivory/[0.03] p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-ivory">Adults</p>
                    <p className="text-xs text-ivory-muted">Ages 13 and above</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-label="Decrease adults"
                      disabled={adults <= 1}
                      onClick={() => setAdults((n) => Math.max(1, n - 1))}
                      className={styles.stepperBtn}
                    >
                      −
                    </button>
                    <span className="w-5 text-center text-sm font-semibold tabular-nums text-ivory">
                      {adults}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase adults"
                      disabled={adults >= 12}
                      onClick={() => setAdults((n) => Math.min(12, n + 1))}
                      className={styles.stepperBtn}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="h-px bg-ivory/[0.08]" />

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-ivory">Children</p>
                    <p className="text-xs text-ivory-muted">Ages 2 to 12</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-label="Decrease children"
                      disabled={children <= 0}
                      onClick={() => setChildren((n) => Math.max(0, n - 1))}
                      className={styles.stepperBtn}
                    >
                      −
                    </button>
                    <span className="w-5 text-center text-sm font-semibold tabular-nums text-ivory">
                      {children}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase children"
                      disabled={children >= 8}
                      onClick={() => setChildren((n) => Math.min(8, n + 1))}
                      className={styles.stepperBtn}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-ivory-muted">{travelersDisplay}</span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveField(null);
                    fieldRefs.current.travelers?.focus();
                  }}
                  className={styles.popoverApplyBtn}
                >
                  Apply
                </button>
              </div>
            </div>
          ) : null}

          {activeField === "tripType" ? (
            <div className="grid gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-ivory-muted">
                    Journey Style
                  </p>
                  <p className="text-sm font-semibold text-ivory">Choose trip type</p>
                </div>
                <button
                  type="button"
                  aria-label="Close trip type picker"
                  onClick={() => {
                    setActiveField(null);
                    fieldRefs.current.tripType?.focus();
                  }}
                  className={styles.popoverClose}
                >
                  ×
                </button>
              </div>

              <div className="grid gap-1">
                {TRIP_TYPE_OPTIONS.map((opt) => {
                  const selected = tripType === opt.label;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setTripType(opt.label);
                        setActiveField(null);
                        fieldRefs.current.tripType?.focus();
                      }}
                      className={`${styles.popoverOption} ${selected ? styles.popoverOptionSelected : ""}`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ivory">{opt.label}</p>
                        <p className="truncate text-xs text-ivory-muted">{opt.subtitle}</p>
                      </div>
                      {selected ? (
                        <span aria-hidden="true" className="text-xs font-semibold text-champagne">
                          ✓
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Mobile Single-Row Frosted Capsule inside Hero -> routes to /search/ */}
      <Link
        href="/search/"
        prefetch={true}
        onTouchStart={() => router.prefetch("/search/")}
        onPointerDown={() => router.prefetch("/search/")}
        aria-label="Search destinations and travel dates"
        className={styles.mobileBar}
      >
        <MobileSearchBarContent />
      </Link>

      {/* Desktop Search Row */}
      <div className={styles.searchRow}>
        {/* 1. Where to? — real-time autocomplete text input */}
        <div
          onClick={() => {
            destInputRef.current?.focus();
            if (destinationQuery.trim().length >= 2) {
              setActiveField("destination");
            } else {
              setActiveField(null);
            }
          }}
          className={`${styles.field} ${showDestinationList ? styles.fieldActive : ""}`}
        >
          <label htmlFor="hero-where-to" className={styles.fieldLabel}>
            Where to?
          </label>
          <input
            ref={destInputRef}
            id="hero-where-to"
            type="text"
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={showDestinationList && suggestions.length > 0}
            aria-controls="hero-destination-listbox"
            aria-label="Where to? Type a destination"
            value={destinationQuery}
            placeholder="Search destinations..."
            onFocus={() => {
              if (destinationQuery.trim().length >= 2) setActiveField("destination");
            }}
            onChange={(e) => {
              const val = e.target.value;
              setDestinationQuery(val);
              setDestinationSlug("");
              setHighlightedIdx(-1);
              setActiveField(val.trim().length >= 2 ? "destination" : null);
            }}
            onKeyDown={handleDestinationKeyDown}
            className={styles.fieldInput}
          />
        </div>

        <span aria-hidden="true" className={styles.divider} />

        {/* 2. Travel dates */}
        <div
          ref={(el) => {
            fieldRefs.current.dates = el;
          }}
          role="button"
          tabIndex={0}
          aria-expanded={activeField === "dates"}
          aria-haspopup="dialog"
          aria-label={`Select travel dates. Current: ${dateDisplay || "Pick your dates"}`}
          onClick={() => toggleField("dates")}
          onKeyDown={(e) => handleFieldKeyDown(e, "dates")}
          className={`${styles.field} ${activeField === "dates" ? styles.fieldActive : ""}`}
        >
          <span className={styles.fieldLabel}>Travel dates</span>
          <span className={`${styles.fieldValue} ${!dateDisplay ? styles.fieldPlaceholder : ""}`}>
            {dateDisplay || "Pick your dates"}
          </span>
        </div>

        <span aria-hidden="true" className={styles.divider} />

        {/* 3. Travelers */}
        <div
          ref={(el) => {
            fieldRefs.current.travelers = el;
          }}
          role="button"
          tabIndex={0}
          aria-expanded={activeField === "travelers"}
          aria-haspopup="dialog"
          aria-label={`Select number of travelers. Current: ${travelersDisplay}`}
          onClick={() => toggleField("travelers")}
          onKeyDown={(e) => handleFieldKeyDown(e, "travelers")}
          className={`${styles.field} ${activeField === "travelers" ? styles.fieldActive : ""}`}
        >
          <span className={styles.fieldLabel}>Travelers</span>
          <span className={styles.fieldValue}>{travelersDisplay}</span>
        </div>

        <span aria-hidden="true" className={styles.divider} />

        {/* 4. Trip type */}
        <div
          ref={(el) => {
            fieldRefs.current.tripType = el;
          }}
          role="button"
          tabIndex={0}
          aria-expanded={activeField === "tripType"}
          aria-haspopup="dialog"
          aria-label={`Select trip type. Current: ${tripType}`}
          onClick={() => toggleField("tripType")}
          onKeyDown={(e) => handleFieldKeyDown(e, "tripType")}
          className={`${styles.field} ${activeField === "tripType" ? styles.fieldActive : ""}`}
        >
          <span className={styles.fieldLabel}>Trip type</span>
          <span className={styles.fieldValue}>{tripType}</span>
        </div>

        {/* Search Button */}
        <button
          type="button"
          onClick={handleSearch}
          onMouseEnter={() => router.prefetch(searchHref)}
          onFocus={() => router.prefetch(searchHref)}
          onPointerDown={() => router.prefetch(searchHref)}
          aria-busy={isSearching}
          className={styles.searchButton}
          aria-label="Search trips"
        >
          {isSearching ? (
            <>
              <Spinner size={18} />
              <span>Searching…</span>
            </>
          ) : (
            <>
              <Icon name="search" size={18} strokeWidth={2.2} />
              <span>Search trips</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
