"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useLivePackages } from "@/lib/use-live-packages";
import { useOrigin } from "@/components/origin/OriginContext";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { useUnlock } from "./Unlock";
import { Icon } from "@/components/ui/Icon";
import { Placeholder } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { ORIGINS, originName } from "@/data/origins";
import { isOwnWay, nextDeparture, priceFrom, upcomingDepartures } from "@/data/queries";
import type { DepartureOrigin, OriginCity, Trip } from "@/data/types";
import { dateRange, rupees, year } from "@/lib/format";

/** Deep link into the booking flow with a departure, city, and guests chosen. */
export function bookHref(slug: string, dep: string, from: string, guests = 2, rooms = 1) {
  return `/book/${slug}/?dep=${encodeURIComponent(dep)}&from=${encodeURIComponent(from)}&guests=${guests}&rooms=${rooms}`;
}

function StatusText({ o }: { o: DepartureOrigin }) {
  if (o.status === "full") return <span className="text-[#a63a2c]">Full · waitlist open</span>;
  if (o.status === "closed") return <span className="text-ink-muted">Closed</span>;
  if (o.status === "confirmed") return <span className="text-ok-paper">Confirmed</span>;
  const inCount = o.seatsTotal - o.seatsAvailable;
  return (
    <span className="text-warn-paper">
      Confirms at {o.minSeats} · {String(inCount).padStart(2, "0")} in
    </span>
  );
}

/** Full plan: every date × origin with exact prices and live seat availability visible by default. */
export function DatesAndPrices({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const own = isOwnWay(trip);
  const deps = upcomingDepartures(trip);

  if (deps.length === 0) {
    return (
      <div className="rounded-3xl border border-paper-line bg-paper-0 p-6 text-center text-ink-muted">
        No open dates right now. Enquire below for upcoming seasonal departures.
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-paper-line bg-paper-0 overflow-hidden">
      {/* Mobile-friendly card list (eliminates 720px horizontal scroll on phones) */}
      <div className="grid divide-y divide-paper-line md:hidden">
        {deps.map((d) => {
          const matching = !own ? d.origins.filter((o) => o.city === origin) : d.origins;
          const visibleOrigins = matching.length ? matching : d.origins.slice(0, 1);
          return visibleOrigins.map((o) => {
            const full = o.status === "full" || o.status === "closed" || o.seatsAvailable < 1;
            return (
              <div key={`${d.id}-${o.city}-m`} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0 space-y-0.5">
                  <p className="tnum text-[0.9375rem] font-semibold text-ink">
                    {dateRange(d.start, d.end)} {year(d.start)}
                  </p>
                  <p className="text-[0.8125rem] text-ink-muted">
                    {own ? "Own way" : `From ${originName(o.city)}`} · <StatusText o={o} />
                  </p>
                  <p className="tnum text-[0.875rem] font-semibold text-ink pt-0.5">
                    {rupees(o.pricePerPerson)} <span className="font-normal text-ink-muted">/ person</span>
                  </p>
                </div>
                {full ? (
                  <Link href={`/enquire/?trip=${trip.slug}`} className="link-arrow shrink-0 !text-[0.75rem]">
                    Waitlist
                  </Link>
                ) : (
                  <Link href={bookHref(trip.slug, d.id, o.city)} className="btn btn-crimson shrink-0 !min-h-10 !px-4 !text-[0.75rem]">
                    Reserve
                  </Link>
                )}
              </div>
            );
          });
        })}
      </div>

      {/* Desktop/Tablet full comparison table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] text-left text-[0.9375rem]">
          <caption className="sr-only">Every date and departure city with prices and seats</caption>
          <thead className="border-b border-paper-line">
            <tr className="t-meta text-ink-muted">
              <th scope="col" className="px-5 py-3 font-medium">Dates</th>
              <th scope="col" className="px-5 py-3 font-medium">{own ? "Arrival" : "From"}</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Per person, twin</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Seats</th>
              <th scope="col" className="px-5 py-3 font-medium">Status</th>
              <th scope="col" className="px-5 py-3"><span className="sr-only">Reserve</span></th>
            </tr>
          </thead>
          <tbody>
            {deps.flatMap((d) =>
              d.origins.map((o, i) => {
                const mine = !own && o.city === origin;
                return (
                  <tr key={d.id + o.city} className={`border-b border-paper-line last:border-b-0 ${mine ? "bg-paper-50" : ""}`}>
                    <td className="tnum px-5 py-3.5 font-semibold">{i === 0 ? `${dateRange(d.start, d.end)} ${year(d.start)}` : ""}</td>
                    <td className="px-5 py-3.5">
                      {own ? "Make your own way" : originName(o.city)}
                      {mine ? <span className="t-meta ml-2 text-crimson">Yours</span> : null}
                    </td>
                    <td className="tnum px-5 py-3.5 text-right font-semibold">{rupees(o.pricePerPerson)}</td>
                    <td className="tnum px-5 py-3.5 text-right">{o.seatsAvailable}</td>
                    <td className="px-5 py-3.5 text-[0.875rem]">
                      <StatusText o={o} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {o.status === "full" || o.status === "closed" || o.seatsAvailable < 1 ? (
                        <Link href={`/enquire/?trip=${trip.slug}`} className="link-arrow !text-[0.75rem]">Waitlist</Link>
                      ) : (
                        <Link href={bookHref(trip.slug, d.id, o.city)} className="btn btn-crimson !min-h-9 !px-4 !text-[0.75rem]">Reserve</Link>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="flex items-center gap-2 border-t border-paper-line px-4 py-3 text-[0.8125rem] text-ink-muted sm:px-5">
        Seats update in real time with confirmed reservations.
      </p>
    </div>
  );
}

/**
 * Clean Airbnb-style Availability & Booking Card:
 * - Single price + live seats line
 * - Unified split box: 1-click Departure Date + Origin (hidden when own-way) + inline Travellers stepper
 * - Total fare integrated into the Reserve CTA (zero duplicate breakdown rows)
 */
export function BookingPanel({
  trip,
  embedded = false,
}: {
  trip: Trip;
  embedded?: boolean;
}) {
  const { origin, setOrigin, detectOrigin, detecting } = useOrigin();
  const { liveBySlug, loading: liveLoading, error: liveError, retry: retryLive } = useLivePackages(450);
  const own = isOwnWay(trip);
  const upcoming = upcomingDepartures(trip);
  const next = nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip);
  const basePrice = priceFrom(trip, own ? undefined : origin);

  const [travellers, setTravellers] = useState(2);
  const [selectedDepId, setSelectedDepId] = useState<string>(next?.departure.id ?? trip.departures[0]?.id ?? "");
  const [editingDate, setEditingDate] = useState(false);

  const selectedDep = trip.departures.find((d) => d.id === selectedDepId) ?? trip.departures[0];
  const selectedOriginObj = selectedDep?.origins.find((o) => o.city === origin) ?? selectedDep?.origins[0];
  const activePrice = selectedOriginObj?.pricePerPerson ?? basePrice ?? 0;

  const formattedSelectedDate = selectedDep
    ? `${dateRange(selectedDep.start, selectedDep.end)} ${year(selectedDep.start)}`
    : "Select date";

  const activeDepId = selectedDep?.id ?? trip.departures[0]?.id ?? "";
  const activeOriginCity = selectedOriginObj?.city ?? origin;
  const liveSlug = selectedDep && selectedOriginObj ? `${selectedDep.id}-${selectedOriginObj.city}` : "";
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
    <div className={embedded ? undefined : "oxd-card"}>
      <div
        className={
          embedded
            ? "grid gap-5"
            : "oxd-card__surface grid gap-5 border border-paper-line/45 p-5"
        }
      >
      {/* 1. Price & Live Seat Count (single clean line) */}
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-1.5">
          <span className="tnum text-[1.5rem] font-bold tracking-tight text-ink">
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
              {isSoldOut ? "Full" : `${liveSeats ?? selectedOriginObj.seatsAvailable} seats left`}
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
            className={`shrink-0 text-ink-muted transition-transform duration-200 ${editingDate ? "rotate-180" : ""}`}
          />
        </button>

        {/* 1-Click Departure Selector (Smooth Expand/Collapse) */}
        <div className="oxd-collapse" data-open={editingDate ? "true" : "false"} aria-hidden={!editingDate}>
          <div className="oxd-collapse__inner">
            <div className="grid gap-1.5 border-t border-paper-line bg-paper-50/70 p-3">
              {(upcoming.length ? upcoming : trip.departures).map((dep) => {
                const o = dep.origins.find((x) => x.city === origin) ?? dep.origins[0];
                const isSelected = dep.id === activeDepId;
                const full = o ? o.status === "full" || o.status === "closed" || o.seatsAvailable < 1 : false;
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
                      {full ? "Full" : `${o?.seatsAvailable ?? 0} left`}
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
                  htmlFor={embedded ? "bp-origin-sheet" : "bp-origin"}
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
                id={embedded ? "bp-origin-sheet" : "bp-origin"}
                value={origin}
                onChange={(e) => setOrigin(e.target.value as OriginCity)}
                className="mt-0.5 w-full bg-transparent text-[0.9375rem] font-medium text-ink-soft outline-none cursor-pointer"
              >
                {ORIGINS.map((o) => (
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

      {/* 3. Primary CTA with Total Fare */}
      <Link
        href={
          isSoldOut
            ? `/enquire/?trip=${trip.slug}`
            : bookHref(trip.slug, activeDepId, activeOriginCity, clampedTravellers, 1)
        }
        className="flex h-12 w-full items-center justify-center rounded-full bg-crimson px-6 text-[0.9375rem] font-semibold text-ivory shadow-xs transition-all hover:bg-crimson-deep active:scale-[0.985]"
      >
        <span key={`${activeDepId}-${clampedTravellers}-${estimatedTotal}`} className="oxd-price-tick">
          {isSoldOut
            ? "Join waitlist"
            : estimatedTotal > 0
            ? `Reserve · ${rupees(estimatedTotal)}`
            : "Check availability"}
        </span>
      </Link>

      {/* 4. Single Quiet Reassurance Line */}
      <p className="text-center text-xs text-ink-muted">
        Free cancellation 21 days before departure
      </p>
      </div>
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
  const price = priceFrom(trip, own ? undefined : origin);

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] border-t border-paper-line bg-paper-0 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(39_38_45/0.08)] lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <p className="tnum truncate text-[1rem] font-bold leading-tight text-ink">
              {price ? rupees(price) : "—"}
              <span className="ml-1 text-xs font-normal text-ink-muted">/ person</span>
            </p>
            <p className="tnum mt-0.5 truncate text-[0.75rem] text-ink-muted underline underline-offset-2">
              {next
                ? `${dateRange(next.departure.start, next.departure.end)} · ${next.origin.seatsAvailable} seats left`
                : "View dates"}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-crimson px-5 text-[0.875rem] font-semibold text-ivory shadow-xs transition-colors hover:bg-crimson-deep active:scale-[0.98] cursor-pointer"
          >
            {next ? "Reserve" : "Check availability"}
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
        <BookingPanel trip={trip} embedded />
      </Modal>
    </>
  );
}

/** Mobile sticky action bar: price · next date · seats · CTA in the thumb zone. */
export function ActionBar({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const own = isOwnWay(trip);
  const next = nextDeparture(trip, own ? undefined : origin);
  const price = priceFrom(trip, own ? undefined : origin);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = `${trip.name} · ONE-X DESTINY`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: trip.subline, url });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    if (navigator?.clipboard) {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    }
  };

  return (
    <div className="action-bar fixed bottom-0 left-0 right-0 z-40 w-full max-w-full overflow-hidden rounded-t-[28px] border-t border-paper-line bg-paper-0 text-ink shadow-[0_-8px_24px_rgb(39_38_45/0.08)] lg:hidden">
      <div className="mx-auto flex w-full max-w-full items-center justify-between gap-2.5 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="tnum truncate text-[0.9375rem] font-semibold leading-tight text-ink">
            {price ? `From ${rupees(price)}` : "—"}
          </p>
          <p className="tnum truncate text-[0.6875rem] text-ink-muted mt-0.5">
            {next ? `${dateRange(next.departure.start, next.departure.end)} · ${next.origin.seatsAvailable} seats` : "No date from your city"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share trip"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-paper-line text-ink-muted hover:text-ink hover:border-ink transition-colors"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
          </button>
          <Link
            href={next ? bookHref(trip.slug, next.departure.id, next.origin.city) : `/enquire/?trip=${trip.slug}`}
            className="btn btn-crimson !min-h-10 flex-none !px-4 text-[0.8125rem] shadow-sm font-medium"
          >
            {next ? "Reserve" : "Enquire"}
          </Link>
        </div>
      </div>
    </div>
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
      "PRODID:-//ONE-X-DESTINY//Trip//EN",
      "BEGIN:VEVENT",
      `UID:${next.departure.id}@onexdestiny.com`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${d(next.departure.start)}`,
      `DTEND;VALUE=DATE:${d(next.departure.end, 1)}`,
      `SUMMARY:ONE-X — ${trip.name}`,
      `DESCRIPTION:Departure dates for ${trip.name} with ONE-X-DESTINY. ${url}`,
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
    <button type="button" onClick={download} className="btn btn-ghost-paper w-full sm:w-auto">
      <Icon name="calendar" size={16} /> Add next date to calendar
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

export function InPageNav({ sections }: { sections: readonly (readonly [string, string])[] }) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.[0] ?? "");
  const [headerVisible, setHeaderVisible] = useState(true);
  const [isLg, setIsLg] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const linksRef = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({ left: 0, width: 0 });

  useEffect(() => {
    const checkLg = () => setIsLg(window.innerWidth >= 1024);
    checkLg();
    window.addEventListener("resize", checkLg);
    return () => window.removeEventListener("resize", checkLg);
  }, []);

  // Synchronize with SiteHeader's visibility event so sticky sub-nav never fights the navbar
  useEffect(() => {
    const onVisibility = (e: Event) => {
      const custom = e as CustomEvent<{ hidden: boolean }>;
      setHeaderVisible(!custom.detail.hidden);
    };
    window.addEventListener("oxd-header-visibility", onVisibility);
    return () => {
      window.removeEventListener("oxd-header-visibility", onVisibility);
    };
  }, []);

  // Track active section on scroll (throttled with RAF)
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const offset = isLg && headerVisible ? 130 : 70;
          let current = sections[0]?.[0] ?? "";
          for (const [id] of sections) {
            const el = document.getElementById(id);
            if (el) {
              const rect = el.getBoundingClientRect();
              if (rect.top <= offset) {
                current = id;
              }
            }
          }
          setActiveId((prev) => (prev !== current ? current : prev));
          ticking = false;
        });
        ticking = true;
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [sections, headerVisible, isLg]);

  // Keep active tab in view horizontally on mobile & position sliding underline indicator
  useEffect(() => {
    const link = linksRef.current[activeId];
    if (link) {
      setIndicator({ left: link.offsetLeft, width: link.offsetWidth });
    }
    if (link && navRef.current) {
      const container = navRef.current.querySelector("[data-nav-scroll]");
      if (container) {
        const linkLeft = link.offsetLeft;
        const linkWidth = link.offsetWidth;
        const containerWidth = container.clientWidth;
        container.scrollTo({
          left: linkLeft - containerWidth / 2 + linkWidth / 2,
          behavior: "smooth",
        });
      }
    }
  }, [activeId, isLg]);

  const scrollTo = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      e.preventDefault();
      const el = document.getElementById(id);
      if (!el) return;
      const navHeight = 48;
      const headerHeight = isLg && headerVisible ? 76 : 0;
      const targetY = el.getBoundingClientRect().top + window.scrollY - (headerHeight + navHeight + 16);
      window.scrollTo({ top: targetY, behavior: "smooth" });
    },
    [headerVisible, isLg]
  );

  const topOffset = isLg && headerVisible ? "76px" : "0px";

  return (
    <nav
      ref={navRef}
      aria-label="On this page"
      style={{ top: topOffset }}
      className="surface-paper sticky z-30 w-full max-w-full min-w-0 border-b border-paper-line bg-paper-50 transition-[top] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
    >
      <div data-nav-scroll className="no-scrollbar relative flex w-full gap-1 overflow-x-auto">
        {indicator.width > 0 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-brass transition-[transform,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] z-10"
            style={{ transform: `translate3d(${indicator.left}px, 0, 0)`, width: `${indicator.width}px` }}
          />
        ) : null}
        {sections.map(([id, label]) => {
          const isActive = activeId === id;
          return (
            <a
              key={id}
              href={`#${id}`}
              ref={(n) => {
                linksRef.current[id] = n;
              }}
              onClick={(e) => scrollTo(e, id)}
              aria-current={isActive ? "true" : undefined}
              className={`relative inline-flex min-h-12 flex-none items-center px-4 text-[0.875rem] transition-colors ${
                isActive ? "text-ink font-semibold" : "text-ink-muted hover:text-ink font-medium"
              }`}
            >
              {label}
            </a>
          );
        })}
      </div>
    </nav>
  );
}

