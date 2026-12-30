"use client";

import { POLICY_SUMMARY } from "@/lib/cancellation-policy";
import { flightsExcluded, priceNote } from "@/lib/flights";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLivePackages } from "@/lib/use-live-packages";
import { useOrigin } from "@/components/origin/OriginContext";
import { Icon } from "@/components/ui/Icon";
import { Placeholder } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { ORIGINS, originName } from "@/data/origins";
import { isOwnWay, nextDeparture, originsForTrip, priceFrom, tripPath, upcomingDepartures } from "@/data/queries";
import type { Departure, Destination, OriginCity, Trip } from "@/data/types";
import { dateRange, rupees, year } from "@/lib/format";
import { firstDayAway, holidayWithin, leaveDays, leavesOn } from "@/lib/leave";
import { absoluteUrl } from "@/lib/site";
import { TripFavouriteButton } from "./TripFavouriteButton";
import { TripShareButton } from "./TripShareButton";

/** Deep link into the booking flow with a departure, city, and guests chosen. */
export function bookHref(slug: string, dep: string, from: string, guests = 2, rooms = 1) {
  return `/book/${slug}/?dep=${encodeURIComponent(dep)}&from=${encodeURIComponent(from)}&guests=${guests}&rooms=${rooms}`;
}

/** `?dep=&guests=` carried over from /search/, applied after hydration. */
function useSearchPreset(trip: Trip) {
  const [preset, setPreset] = useState<{ dep?: string; guests: number }>({ guests: 2 });
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const guests = Number.parseInt(sp.get("guests") ?? "", 10);
    const dep = sp.get("dep");
    setPreset({
      guests: Number.isFinite(guests) && guests >= 1 && guests <= 10 ? guests : 2,
      dep: dep && trip.departures.some((d) => d.id === dep) ? dep : undefined,
    });
  }, [trip.departures]);
  return preset;
}

/** A departure as it applies to the visitor's city, with live seats when loaded. */
function departureFor(
  trip: Trip,
  departure: Departure,
  city: OriginCity,
  liveBySlug: ReturnType<typeof useLivePackages>["liveBySlug"]
) {
  const o = departure.origins.find((x) => x.city === city) ?? departure.origins[0];
  const key = `${trip.slug}--${departure.id}--${o.city}`;
  const seats = liveBySlug && key in liveBySlug ? liveBySlug[key].seatsLeft : o.seatsAvailable;
  const full = o.status === "full" || o.status === "closed" || seats < 1;
  return { departure, o, seats, full, label: `${dateRange(departure.start, departure.end)} ${year(departure.start)}` };
}

/** "You leave Mumbai Thu 14 Jan evening, 4 days of leave", or just the leave when they make their own way. */
function leaveLine(trip: Trip, departure: Departure, city: OriginCity): string {
  const depart = trip.transit?.[city]?.[0]?.depart;
  const away = firstDayAway(departure.start, depart);
  const n = leaveDays(away, departure.end);
  const holiday = holidayWithin(away, departure.end);
  const leave = `${n === 0 ? "no leave needed" : `${n} ${n === 1 ? "day" : "days"} of leave`}${holiday ? `, over ${holiday}` : ""}`;
  const on = isOwnWay(trip) ? null : leavesOn(departure.start, depart);
  return on ? `You leave ${originName(city)} ${on}, ${leave}` : leave.charAt(0).toUpperCase() + leave.slice(1);
}

/** Holds the space of "10 seats left" until the live count arrives, so the number never jumps. */
function SeatsPending() {
  return (
    <span aria-label="Checking seats" className="inline-block h-[0.9em] w-[6.5em] translate-y-[0.1em] animate-pulse rounded bg-paper-line motion-reduce:animate-none" />
  );
}

const moreDates = (n: number) => `${n} more ${n === 1 ? "date" : "dates"}`;

/** The trip's "Starts from" fact, following the header's city picker. */
export function StartsFrom({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  if (isOwnWay(trip)) return <>Your own way</>;
  const origins = originsForTrip(trip);
  return <>{originName(origins.includes(origin) ? origin : origins[0])}</>;
}

/** Desktop sidebar card: price, next date, Reserve, then Save and Share. */
export function TripPriceCard({ trip, destination }: { trip: Trip; destination: Destination }) {
  const { origin } = useOrigin();
  const { liveBySlug } = useLivePackages(450);
  const preset = useSearchPreset(trip);
  const own = isOwnWay(trip);
  const deps = upcomingDepartures(trip);
  const nextId = preset.dep ?? (nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip))?.departure.id;
  const departure = deps.find((d) => d.id === nextId) ?? deps[0];
  const selected = departure ? departureFor(trip, departure, origin, liveBySlug) : null;
  const price = priceFrom(trip, own ? undefined : origin) || priceFrom(trip);

  return (
    <div className="grid gap-5 rounded-[28px] border border-paper-line bg-paper-0 p-8">
      <div className="grid gap-1">
        <p className="t-meta text-ink-muted">From</p>
        <p data-move={`price:${trip.slug}`} className="font-price mt-1 w-fit text-[2.75rem] font-bold leading-none tracking-tight text-ink">
          {price ? rupees(price) : "—"}
        </p>
        <p className="t-body-sm text-ink-muted">{priceNote(trip)}</p>
      </div>

      <div className="grid gap-1.5 border-t border-paper-line pt-4">
        <p className="t-meta text-ink-muted">Dates</p>
        <p className="tnum t-body-sm font-bold text-ink">
          {selected
            ? `Next: ${selected.label}${deps.length > 1 ? ` · ${moreDates(deps.length - 1)}` : ""}`
            : "No open dates right now"}
        </p>
        {selected ? <p className="t-body-sm text-ink-muted">{leaveLine(trip, selected.departure, selected.o.city)}</p> : null}
      </div>

      <Link
        href={
          selected && !selected.full
            ? bookHref(trip.slug, selected.departure.id, selected.o.city, preset.guests)
            : `/enquire/?trip=${trip.slug}`
        }
        className="btn btn-crimson w-full !min-h-14"
      >
        {!selected ? "Enquire" : selected.full ? "Join waitlist" : "Reserve this trip"}
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="block" />
        <TripShareButton trip={trip} destination={destination} variant="block" />
      </div>

      <p className="t-body-sm text-ink-muted">
        {POLICY_SUMMARY} ·{" "}
        <Link href={`/enquire/?trip=${trip.slug}`} className="text-ink underline underline-offset-4">
          Ask us
        </Link>
      </p>
    </div>
  );
}

/** Next departure as a row, the rest behind "See more dates". */
export function TripDates({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const { liveBySlug } = useLivePackages(450);
  const preset = useSearchPreset(trip);
  const [expanded, setExpanded] = useState(false);
  const own = isOwnWay(trip);
  const deps = upcomingDepartures(trip);

  if (deps.length === 0) {
    return (
      <p className="rounded-3xl border border-paper-line bg-paper-0 p-6 text-ink-muted">
        No open dates right now. Enquire for upcoming seasonal departures.
      </p>
    );
  }

  const [first, ...rest] = deps;
  const row = (d: Departure) => {
    const { o, seats, full, label } = departureFor(trip, d, origin, liveBySlug);
    return (
      <Link
        key={d.id}
        href={full ? `/enquire/?trip=${trip.slug}` : bookHref(trip.slug, d.id, o.city, preset.guests)}
        className="flex items-center justify-between gap-4 rounded-[20px] border border-paper-line bg-paper-0 px-5 py-4 transition-colors hover:border-ink/40"
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="tnum font-bold text-ink">{label}</span>
          <span className="t-body-sm text-ink-muted">
            {trip.days} days · {own ? "Own way" : `From ${originName(o.city)}`} ·{" "}
            {full ? "Full, join the waitlist" : liveBySlug ? `${seats} seats left` : <SeatsPending />}
          </span>
          <span className="t-body-sm text-ink-muted">{leaveLine(trip, d, o.city)}</span>
        </span>
        <span className="font-price flex-none font-bold text-ink">{rupees(o.pricePerPerson)}</span>
      </Link>
    );
  };

  return (
    <div className="grid gap-3">
      {row(first)}

      {rest.length ? (
        <>
          <div className="oxd-collapse -mt-3" data-open={expanded} inert={!expanded}>
            <div className="oxd-collapse__inner">
              <div className="grid gap-3 pt-3">{rest.map(row)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 self-start justify-self-start t-body-sm font-bold text-ink"
          >
            {expanded ? "See fewer dates" : `See ${moreDates(rest.length)}`}
            <Icon name="chevron" size={14} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        </>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 text-[0.8125rem] text-ink-muted">
        <span>{flightsExcluded(trip) ? "Prices are per person, twin share, including GST. Flights aren’t included." : "Prices are per person, twin share, including GST."}</span>
        <CalendarButton trip={trip} url={absoluteUrl(tripPath(trip))} />
      </div>
    </div>
  );
}

/** Date, city and traveller pickers with a live total, for the mobile booking sheet. */
export function BookingPanel({ trip }: { trip: Trip }) {
  const { origin, setOrigin, detectOrigin, detecting } = useOrigin();
  const { liveBySlug, loading: liveLoading, error: liveError, retry: retryLive } = useLivePackages(450);
  const own = isOwnWay(trip);
  const upcoming = useMemo(() => upcomingDepartures(trip), [trip]);
  const next = nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip);
  const basePrice = priceFrom(trip, own ? undefined : origin);

  const [travellers, setTravellers] = useState(2);
  const [selectedDepId, setSelectedDepId] = useState<string>(next?.departure.id ?? trip.departures[0]?.id ?? "");
  const [editingDate, setEditingDate] = useState(false);

  // Pre-seed travellers & departure from /search/ URL query params (?guests=&dep=)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const gParam = Number.parseInt(sp.get("guests") ?? "", 10);
    if (Number.isFinite(gParam) && gParam >= 1 && gParam <= 10) {
      setTravellers(gParam);
    }
    const depParam = sp.get("dep");
    if (depParam && upcoming.some((d) => d.id === depParam)) {
      setSelectedDepId(depParam);
    }
  }, [upcoming]);

  const selectedDep = trip.departures.find((d) => d.id === selectedDepId) ?? next?.departure ?? trip.departures[0];
  const selectedOriginObj = selectedDep?.origins.find((o) => o.city === origin) ?? selectedDep?.origins[0];
  const activePrice = selectedOriginObj?.pricePerPerson ?? basePrice ?? 0;

  const formattedSelectedDate = selectedDep
    ? `${dateRange(selectedDep.start, selectedDep.end)} ${year(selectedDep.start)}`
    : "Select date";

  const activeDepId = selectedDep?.id ?? trip.departures[0]?.id ?? "";
  const activeOriginCity = selectedOriginObj?.city ?? origin;
  const liveSlug =
    selectedDep && selectedOriginObj
      ? `${trip.slug}--${selectedDep.id}--${selectedOriginObj.city}`
      : "";
  const liveSeats = liveBySlug && liveSlug && liveSlug in liveBySlug ? liveBySlug[liveSlug].seatsLeft : selectedOriginObj?.seatsAvailable;
  const maxTravellers = Math.max(1, Math.min(10, liveSeats ?? 10));
  const clampedTravellers = Math.min(travellers, maxTravellers);
  const estimatedTotal = activePrice * clampedTravellers;
  const isSoldOut =
    selectedOriginObj
      ? selectedOriginObj.status === "full" ||
        selectedOriginObj.status === "closed" ||
        (liveSeats ?? selectedOriginObj.seatsAvailable) < 1
      : false;

  return (
    <div className="grid gap-5">
      {/* 1. Price & Live Seat Count (single clean line) */}
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-1.5">
          <span className="font-price text-[1.5rem] font-bold tracking-tight text-ink">
            {activePrice ? rupees(activePrice) : "—"}
          </span>
          <span className="t-body-sm text-ink-muted">/ person</span>
        </div>
        <div className="flex items-center gap-2">
          {liveLoading ? (
            <span aria-hidden="true" className="oxd-skeleton inline-block h-5 w-24 rounded-full" />
          ) : liveError ? (
            <button
              type="button"
              onClick={retryLive}
              className="inline-flex items-center gap-1 rounded-full border border-crimson/25 px-2.5 py-0.5 text-[0.6875rem] font-medium text-crimson hover:bg-crimson/5 cursor-pointer"
            >
              <span>Offline · Retry</span>
            </button>
          ) : selectedOriginObj ? (
            <span className="inline-flex items-center gap-1.5 t-meta text-ink-muted">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isSoldOut
                    ? "bg-crimson"
                    : (liveSeats ?? selectedOriginObj.seatsAvailable) <= 3
                    ? "bg-amber-500"
                    : "bg-ok-paper"
                }`}
              />
              {isSoldOut ? "Full" : liveBySlug ? `${liveSeats ?? selectedOriginObj.seatsAvailable} seats left` : <SeatsPending />}
            </span>
          ) : null}
          <Placeholder show={trip.provisional} />
        </div>
      </div>

      {/* 2. Unified Split Selector Box */}
      <div className="overflow-hidden rounded-3xl border border-paper-line bg-paper-0">
        {/* Top Row: Departure Date */}
        <button
          type="button"
          onClick={() => setEditingDate((v) => !v)}
          aria-expanded={editingDate}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-paper-50/80 cursor-pointer"
        >
          <div className="min-w-0">
            <span className="block text-[0.625rem] font-bold uppercase tracking-[0.1em] text-ink">
              Departure
            </span>
            <span className="mt-0.5 block truncate text-[0.9375rem] font-medium text-ink-soft">
              {formattedSelectedDate}
            </span>
          </div>
          <Icon
            name="chevron"
            size={16}
            className={`shrink-0 text-ink-muted transition-transform duration-quick ${editingDate ? "rotate-180" : ""}`}
          />
        </button>

        {/* 1-Click Departure Selector (Smooth Expand/Collapse) */}
        <div className="oxd-collapse" data-open={editingDate ? "true" : "false"} aria-hidden={!editingDate}>
          <div className="oxd-collapse__inner">
            <div className="grid gap-1.5 border-t border-paper-line bg-paper-50/70 p-3">
              {upcoming.map((dep) => {
                // Same live seat count as the dates on the page, so the two never disagree.
                const { seats, full } = departureFor(trip, dep, origin, liveBySlug);
                const isSelected = dep.id === activeDepId;
                return (
                  <button
                    key={dep.id}
                    type="button"
                    disabled={full || !editingDate}
                    tabIndex={editingDate ? 0 : -1}
                    onClick={() => {
                      setSelectedDepId(dep.id);
                      setEditingDate(false);
                    }}
                    className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-[0.8125rem] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isSelected
                        ? "border-crimson bg-paper-0 font-semibold text-ink shadow-2xs"
                        : "border-paper-line bg-paper-0/70 text-ink-soft hover:border-ink/40"
                    }`}
                  >
                    <span className="tnum">
                      {dateRange(dep.start, dep.end)} {year(dep.start)}
                    </span>
                    <span className="t-meta text-ink-muted">
                      {full ? "Full" : liveBySlug ? `${seats} left` : <SeatsPending />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Row: Leaving From (only if not own-way) & Inline Travellers Stepper */}
        <div
          className={`grid border-t border-paper-line ${
            own ? "grid-cols-1" : "grid-cols-2 divide-x divide-paper-line"
          }`}
        >
          {!own ? (
            <div className="px-4 py-3">
              <div className="flex items-center justify-between gap-1">
                <label
                  htmlFor="bp-origin-sheet"
                  className="block text-[0.625rem] font-bold uppercase tracking-[0.1em] text-ink"
                >
                  From
                </label>
                <button
                  type="button"
                  onClick={() => void detectOrigin()}
                  disabled={detecting}
                  title="Auto-detect my city"
                  className="text-[0.625rem] font-semibold text-crimson hover:underline cursor-pointer disabled:opacity-50"
                >
                  {detecting ? "…" : "Auto"}
                </button>
              </div>
              <select
                id="bp-origin-sheet"
                value={activeOriginCity}
                onChange={(e) => setOrigin(e.target.value as OriginCity)}
                className="mt-0.5 w-full bg-transparent text-[0.9375rem] font-medium text-ink-soft outline-none cursor-pointer"
              >
                {/* Only the cities this date leaves from, so the city shown is the one that's booked. */}
                {ORIGINS.filter((o) => !selectedDep || selectedDep.origins.some((x) => x.city === o.slug)).map((o) => (
                  <option key={o.slug} value={o.slug}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div>
              <span className="block text-[0.625rem] font-bold uppercase tracking-[0.1em] text-ink">
                Travellers
              </span>
              <span className="mt-0.5 block text-[0.9375rem] font-medium text-ink-soft tnum">
                {clampedTravellers} {clampedTravellers === 1 ? "guest" : "guests"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={clampedTravellers <= 1}
                onClick={() => setTravellers(Math.max(1, clampedTravellers - 1))}
                aria-label="Decrease travellers"
                className="grid h-7 w-7 place-items-center rounded-full border border-paper-line bg-paper-0 text-sm text-ink disabled:opacity-35 hover:border-ink cursor-pointer"
              >
                −
              </button>
              <button
                type="button"
                disabled={clampedTravellers >= maxTravellers}
                onClick={() => setTravellers(Math.min(maxTravellers, clampedTravellers + 1))}
                aria-label="Increase travellers"
                className="grid h-7 w-7 place-items-center rounded-full border border-paper-line bg-paper-0 text-sm text-ink disabled:opacity-35 hover:border-ink cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {selectedDep && selectedOriginObj ? (
        <p className="-mt-1 text-sm text-ink-soft">{leaveLine(trip, selectedDep, selectedOriginObj.city)}</p>
      ) : null}

      {/* 3. Primary CTA with Total Fare */}
      <Link
        href={
          isSoldOut
            ? `/enquire/?trip=${trip.slug}`
            : bookHref(trip.slug, activeDepId, activeOriginCity, clampedTravellers, 1)
        }
        className="flex h-12 w-full items-center justify-center rounded-full bg-crimson px-6 text-[0.9375rem] font-semibold text-ivory shadow-xs transition-all hover:bg-crimson-deep active:scale-[0.985]"
      >
        <span key={`${activeDepId}-${clampedTravellers}-${estimatedTotal}`} className="oxd-price-tick font-price">
          {isSoldOut
            ? "Join waitlist"
            : estimatedTotal > 0
            ? `Reserve · ${rupees(estimatedTotal)}`
            : "Check availability"}
        </span>
      </Link>

      {/* 4. Single Quiet Reassurance Line */}
      <p className="text-center text-xs text-ink-muted">
        {POLICY_SUMMARY}
      </p>
    </div>
  );
}

/**
 * Mobile Sticky Bottom Bar + Bottom Sheet Drawer (Airbnb / Baymard mobile pattern):
 * - Keeps mobile page flow clean & uninterrupted while keeping Reserve 1 tap away at any scroll depth
 * - Tapping opens our smooth bottom-sheet <Modal> with the streamlined BookingPanel
 */
export function MobileBookingBar({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const [open, setOpen] = useState(false);
  const own = isOwnWay(trip);
  const next = nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip);
  const price = priceFrom(trip, own ? undefined : origin) || priceFrom(trip);

  return (
    <>
      <div className="move-paybar fixed inset-x-0 bottom-0 z-40 border-t border-paper-line bg-paper-0 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.75rem] leading-tight text-ink-muted">From</p>
            <p data-move={`price:${trip.slug}`} className="font-price w-fit text-[1.375rem] font-bold leading-tight text-ink">{price ? rupees(price) : "—"}</p>
            <p className="truncate text-[0.75rem] leading-tight text-ink-muted">{priceNote(trip, true)}</p>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-crimson px-6 text-[0.9375rem] font-bold text-ivory transition-colors hover:bg-crimson-deep active:scale-[0.98]"
          >
            <Icon name="calendar" size={18} />
            {next ? "Reserve" : "Check dates"}
          </button>
        </div>
      </div>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        size="sm"
        labelledBy="mobile-reserve-title"
        header={
          <div className="min-w-0">
            <h2 id="mobile-reserve-title" className="t-title text-ink truncate">
              {trip.name}
            </h2>
            <p className="t-body-sm text-ink-muted">Choose date &amp; travellers</p>
          </div>
        }
      >
        <BookingPanel trip={trip} />
      </Modal>
    </>
  );
}

/** Builds a real .ics file in the browser — no server involved. */
export function CalendarButton({ trip, url }: { trip: Trip; url: string }) {
  const { origin } = useOrigin();
  const next = nextDeparture(trip, isOwnWay(trip) ? undefined : origin) ?? nextDeparture(trip);
  if (!next) return null;
  function download() {
    if (!next) return;
    const d = (iso: string, add = 0) => {
      const dt = new Date(`${iso}T00:00:00Z`);
      dt.setUTCDate(dt.getUTCDate() + add);
      return dt.toISOString().slice(0, 10).replace(/-/g, "");
    };
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//One X Destiny//Trip//EN",
      "BEGIN:VEVENT",
      `UID:${next.departure.id}@onexdestiny.com`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${d(next.departure.start)}`,
      `DTEND;VALUE=DATE:${d(next.departure.end, 1)}`,
      `SUMMARY:One X Destiny — ${trip.name}`,
      `DESCRIPTION:Departure dates for ${trip.name} with One X Destiny. ${url}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    try {
      const blob = new Blob([ics], { type: "text/calendar" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `onex-${trip.slug}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      /* ignore */
    }
  }
  return (
    <button
      type="button"
      onClick={download}
      className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 font-semibold text-ink hover:underline"
    >
      <Icon name="calendar" size={14} /> Add next date to calendar
    </button>
  );
}

export function NotYet({ label }: { label: string }) {
  return (
    <button type="button" disabled className="btn btn-ghost-paper w-full sm:w-auto" title="Available upon request">
      {label}
    </button>
  );
}

export function GetFirstWordLink() {
  return (
    <Link href="/enquire/" className="btn btn-ghost-paper">
      Ask us
    </Link>
  );
}

/** Shows the lead paragraph; the rest stays in the HTML until asked for. */
export function ReadMore({ lead, children }: { lead: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-4 t-body-l leading-[1.75] text-ink-soft">
      {lead}
      {/* Kept in the HTML while closed so the full text is still indexed. */}
      <div className={open ? "grid gap-4" : "hidden"}>
        {children}
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="cursor-pointer justify-self-start t-body-sm font-bold text-ink underline underline-offset-4"
      >
        {open ? "Read less" : "Read more"}
      </button>
    </div>
  );
}
