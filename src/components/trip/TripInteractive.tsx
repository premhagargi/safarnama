"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getLenis } from "@/components/scroll/SmoothScroll";
import { useOrigin } from "@/components/origin/OriginContext";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { useUnlock } from "./Unlock";
import { Icon } from "@/components/ui/Icon";
import { Placeholder } from "@/components/ui/primitives";
import { originName } from "@/data/origins";
import { isOwnWay, nextDeparture, priceFrom, upcomingDepartures } from "@/data/queries";
import type { DepartureOrigin, Trip } from "@/data/types";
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
      <div className="border border-paper-line bg-paper-0 p-6 text-center text-ink-muted">
        No open dates right now. Enquire below for upcoming seasonal departures.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-paper-line bg-paper-0">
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
                    {mine ? <span className="t-meta ml-2 text-brass">Yours</span> : null}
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
                      <Link href={bookHref(trip.slug, d.id, o.city)} className="btn btn-primary-paper !min-h-9 !px-4 !text-[0.75rem]">Reserve</Link>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
      <p className="flex items-center gap-2 border-t border-paper-line px-5 py-3 text-[0.8125rem] text-ink-muted">
        Seats update in real time with confirmed reservations.
      </p>
    </div>
  );
}

function getNightsSummary(trip: Trip): string {
  if (trip.slug.includes("varanasi")) return "5N Varanasi";
  if (trip.slug.includes("thailand")) return "2N Bangkok, 3N Chiang Mai";
  if (trip.slug.includes("dubai")) return "4N Dubai, 1N Desert Oasis";
  if (trip.slug.includes("malaysia")) return "3N Kuala Lumpur, 2N Penang";
  if (trip.slug.includes("singapore")) return "4N Singapore";
  if (trip.slug.includes("vietnam")) return "2N Hanoi, 1N Halong Bay, 2N Hoi An";
  if (trip.slug.includes("jodhpur") || trip.slug.includes("jaisalmer") || trip.slug.includes("golden-fort")) return "2N Jodhpur, 2N Jaisalmer, 1N Khuri";
  if (trip.slug.includes("spiti")) return "1N Shimla, 1N Sangla, 1N Nako, 1N Tabo, 2N Kaza, 1N Kalpa";
  if (trip.slug.includes("ladakh")) return "3N Leh, 1N Nubra, 1N Pangong, 1N Hanle";
  if (trip.slug.includes("meghalaya")) return "2N Shillong, 2N Cherrapunjee, 1N Mawlynnong";
  if (trip.slug.includes("kashmir")) return "2N Srinagar, 2N Gulmarg, 1N Pahalgam";
  return `${trip.nights}N in ${trip.name.split(":")[0].trim()}`;
}

/** Desktop sticky booking panel with ORN/MMT styled interactive datepicker & rooms editor. */
export function BookingPanel({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const own = isOwnWay(trip);
  const next = nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip);
  const basePrice = priceFrom(trip, own ? undefined : origin);

  // 1. Rooms & Guests state
  const [rooms, setRooms] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [editingGuests, setEditingGuests] = useState(false);

  // 2. Selected departure & start date
  const [selectedDepId, setSelectedDepId] = useState<string>(next?.departure.id ?? trip.departures[0]?.id ?? "");
  const [selectedDateStr, setSelectedDateStr] = useState<string>(next?.departure.start ?? trip.departures[0]?.start ?? "");
  const [editingDate, setEditingDate] = useState(false);

  // Calendar month view
  const [viewDate, setViewDate] = useState<Date>(() => {
    const s = next?.departure.start ?? trip.departures[0]?.start;
    if (s) {
      const parts = s.split("-");
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, 1);
    }
    return new Date();
  });

  const selectedDep = trip.departures.find((d) => d.id === selectedDepId) ?? trip.departures[0];
  const selectedOriginObj = selectedDep?.origins.find((o) => o.city === origin) ?? selectedDep?.origins[0];
  const activePrice = selectedOriginObj?.pricePerPerson ?? basePrice ?? 0;

  // Calendar calculations
  const yearNum = viewDate.getFullYear();
  const monthNum = viewDate.getMonth();
  const monthName = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const firstDayWeekday = new Date(yearNum, monthNum, 1).getDay(); // 0 = Sun
  const totalDays = new Date(yearNum, monthNum + 1, 0).getDate();

  const prevMonth = () => {
    setViewDate(new Date(yearNum, monthNum - 1, 1));
  };
  const nextMonth = () => {
    setViewDate(new Date(yearNum, monthNum + 1, 1));
  };

  // Format chosen start date label
  const formattedSelectedDate = (() => {
    if (selectedDep && selectedDep.start === selectedDateStr) {
      return `${dateRange(selectedDep.start, selectedDep.end)} ${year(selectedDep.start)}`;
    }
    if (selectedDateStr) {
      const d = new Date(selectedDateStr + "T00:00:00Z");
      return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    }
    return "Select date";
  })();

  const activeDepId = selectedDep?.id ?? trip.departures[0]?.id ?? "";
  const activeOriginCity = selectedOriginObj?.city ?? origin;

  return (
    <div className="grid gap-4 border border-paper-line bg-paper-0 p-5 sm:p-6 shadow-xs">
      {/* Social Urgency */}
      <div className="flex items-center gap-2 border-b border-paper-line pb-3 text-[0.8125rem] text-brass font-medium">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brass opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-brass" />
        </span>
        <span>Last booked 4 hours ago</span>
      </div>

      {/* From Price */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="t-meta text-ink-muted">From, per person</p>
          <p className="tnum mt-1 text-[2.25rem] font-light leading-none tracking-[-0.02em]">
            {activePrice ? rupees(activePrice) : "—"}
          </p>
          {adults > 1 && activePrice > 0 ? (
            <p className="tnum text-[0.75rem] text-ink-muted mt-1">
              Est. {rupees(activePrice * adults)} total for {adults} guests
            </p>
          ) : null}
        </div>
        <Placeholder show={trip.provisional} />
      </div>

      {/* Origin City Picker */}
      {!own ? (
        <div className="grid gap-1">
          <p className="t-meta text-ink-muted">Leaving from</p>
          <OriginPicker tone="paper" />
        </div>
      ) : null}

      {/* ── 1. Rooms & Guests ──────────────────────────────────── */}
      <div className="border-t border-paper-line pt-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-paper-100 text-[0.75rem] font-semibold text-ink">
              1
            </span>
            <span className="font-semibold text-[0.875rem] text-ink">Rooms & Guests</span>
          </div>
          <button
            type="button"
            onClick={() => setEditingGuests((v) => !v)}
            className="text-[0.8125rem] font-medium text-brass hover:underline"
          >
            {editingGuests ? "Done" : "Edit"}
          </button>
        </div>
        <p className="tnum mt-1 pl-7 text-[0.875rem] text-ink-muted">
          {rooms} room{rooms > 1 ? "s" : ""}, {adults} adult{adults > 1 ? "s" : ""}
          {children > 0 ? `, ${children} child${children > 1 ? "ren" : ""}` : ""}
        </p>

        {editingGuests && (
          <div className="mt-2.5 ml-7 grid gap-3 rounded-md border border-paper-line bg-paper-50 p-3 text-[0.8125rem]">
            {/* Rooms */}
            <div className="flex items-center justify-between">
              <span>Rooms</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={rooms <= 1}
                  onClick={() => setRooms(Math.max(1, rooms - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-paper-line bg-paper-0 font-semibold disabled:opacity-30 hover:bg-white"
                >
                  −
                </button>
                <span className="tnum w-5 text-center font-medium">{rooms}</span>
                <button
                  type="button"
                  disabled={rooms >= 5}
                  onClick={() => setRooms(Math.min(5, rooms + 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-paper-line bg-paper-0 font-semibold disabled:opacity-30 hover:bg-white"
                >
                  +
                </button>
              </div>
            </div>

            {/* Adults */}
            <div className="flex items-center justify-between">
              <div>
                <span>Adults</span>
                <span className="block text-[0.6875rem] text-ink-muted">12+ years</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={adults <= 1}
                  onClick={() => setAdults(Math.max(1, adults - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-paper-line bg-paper-0 font-semibold disabled:opacity-30 hover:bg-white"
                >
                  −
                </button>
                <span className="tnum w-5 text-center font-medium">{adults}</span>
                <button
                  type="button"
                  disabled={adults >= 10}
                  onClick={() => setAdults(Math.min(10, adults + 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-paper-line bg-paper-0 font-semibold disabled:opacity-30 hover:bg-white"
                >
                  +
                </button>
              </div>
            </div>

            {/* Children */}
            <div className="flex items-center justify-between">
              <div>
                <span>Children</span>
                <span className="block text-[0.6875rem] text-ink-muted">0–11 years</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={children <= 0}
                  onClick={() => setChildren(Math.max(0, children - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-paper-line bg-paper-0 font-semibold disabled:opacity-30 hover:bg-white"
                >
                  −
                </button>
                <span className="tnum w-5 text-center font-medium">{children}</span>
                <button
                  type="button"
                  disabled={children >= 6}
                  onClick={() => setChildren(Math.min(6, children + 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-paper-line bg-paper-0 font-semibold disabled:opacity-30 hover:bg-white"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── 2. Nights in each city ─────────────────────────────── */}
      <div className="border-t border-paper-line pt-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-paper-100 text-[0.75rem] font-semibold text-ink">
              2
            </span>
            <span className="font-semibold text-[0.875rem] text-ink">Nights in each city</span>
          </div>
          <Link
            href={`/enquire/?trip=${trip.slug}&custom=nights`}
            className="text-[0.8125rem] font-medium text-brass hover:underline"
          >
            Edit
          </Link>
        </div>
        <p className="mt-1 pl-7 text-[0.75rem] text-ink-muted">Stay longer or shorter in any city.</p>
        <div className="mt-2 ml-7 inline-block rounded border border-paper-line bg-paper-50 px-2.5 py-1 text-[0.8125rem] font-medium text-ink">
          {getNightsSummary(trip)}
        </div>
      </div>

      {/* ── 3. Choose your start date ─────────────────────────────── */}
      <div className="border-t border-paper-line pt-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-paper-100 text-[0.75rem] font-semibold text-ink">
              3
            </span>
            <span className="font-semibold text-[0.875rem] text-ink">Choose your start date</span>
          </div>
          <button
            type="button"
            onClick={() => setEditingDate((v) => !v)}
            className="text-[0.8125rem] font-medium text-brass hover:underline"
          >
            {editingDate ? "Done" : "Edit"}
          </button>
        </div>
        <p className="mt-1 pl-7 text-[0.75rem] text-ink-muted leading-snug">
          Private departures run daily — pick any available day and we tailor the trip around it.
        </p>

        {/* Selected date readout (clickable to open calendar like ORN) */}
        <div
          onClick={() => setEditingDate((v) => !v)}
          className="mt-2.5 ml-7 flex cursor-pointer flex-col gap-0.5 border-l-2 border-brass pl-2.5 py-1 hover:bg-ink/[0.03] transition-colors rounded-r"
        >
          <div className="flex items-center justify-between">
            <p className="tnum text-[0.8125rem] font-semibold text-ink">
              Start date · {formattedSelectedDate}
            </p>
            {!editingDate && (
              <span className="text-[0.75rem] text-brass font-medium hover:underline pr-1">
                Change date
              </span>
            )}
          </div>
          {selectedOriginObj ? (
            <p className="tnum text-[0.75rem] text-ink-muted">
              {selectedOriginObj.seatsAvailable} seats available · <StatusText o={selectedOriginObj} />
            </p>
          ) : (
            <p className="text-[0.75rem] text-ink-muted">Custom private departure date selected</p>
          )}
        </div>

        {/* Interactive Month Datepicker — Open transparent ORN style without cream background */}
        {editingDate && (
          <div className="mt-3 ml-7 border-t border-paper-line/60 bg-transparent pt-3 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-2">
              <button
                type="button"
                onClick={prevMonth}
                className="flex h-7 w-7 items-center justify-center rounded-full text-ink hover:bg-ink/5 transition-colors"
                aria-label="Previous month"
              >
                ‹
              </button>
              <span className="font-semibold text-[0.875rem] tracking-tight text-ink">
                {monthName}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="flex h-7 w-7 items-center justify-center rounded-full text-ink hover:bg-ink/5 transition-colors"
                aria-label="Next month"
              >
                ›
              </button>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 pb-1 text-center text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
              <span>Su</span>
              <span>Mo</span>
              <span>Tu</span>
              <span>We</span>
              <span>Th</span>
              <span>Fr</span>
              <span>Sa</span>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-y-1 text-center text-[0.78125rem]">
              {Array.from({ length: firstDayWeekday }).map((_, i) => (
                <span key={`blank-${i}`} />
              ))}
              {Array.from({ length: totalDays }, (_, i) => {
                const day = i + 1;
                const dayIso = `${yearNum}-${String(monthNum + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const matchingDep = trip.departures.find((d) => d.start === dayIso);
                const isSelected = selectedDateStr === dayIso;
                const hasDeparture = Boolean(matchingDep);

                return (
                  <button
                    key={`day-${day}`}
                    type="button"
                    onClick={() => {
                      setSelectedDateStr(dayIso);
                      if (matchingDep) {
                        setSelectedDepId(matchingDep.id);
                      }
                    }}
                    className={`relative flex h-7 w-7 mx-auto items-center justify-center rounded-full transition-all ${
                      isSelected
                        ? "bg-[#16140f] text-[#fbf8f3] font-semibold shadow-xs"
                        : hasDeparture
                        ? "font-semibold text-ink hover:bg-brass/20"
                        : "text-ink-muted/80 hover:bg-ink/5"
                    }`}
                    title={hasDeparture ? `Available departure: ${matchingDep?.id}` : `Select ${dayIso}`}
                  >
                    <span>{day}</span>
                    {hasDeparture && !isSelected && (
                      <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-brass" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-paper-line/50 pt-2 text-[0.75rem]">
              <span className="text-ink-muted flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-brass inline-block" />
                <span>Available departures</span>
              </span>
              <button
                type="button"
                onClick={() => setEditingDate(false)}
                className="font-medium text-brass hover:underline"
              >
                Close calendar ✓
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── CTA Button ─────────────────────────────────────────── */}
      <Link
        href={bookHref(trip.slug, activeDepId, activeOriginCity, adults, rooms)}
        className="btn btn-primary-paper w-full text-center mt-2"
        aria-describedby="booking-note"
      >
        Check availability & price →
      </Link>

      <p id="booking-note" className="-mt-1 text-center text-[0.75rem] text-ink-muted leading-tight">
        We'll confirm live availability and your final price for these dates.
      </p>

      {/* Policy Link */}
      <div className="text-center">
        <Link
          href="/policies/cancellation/"
          className="text-[0.75rem] text-ink-muted hover:text-ink underline underline-offset-2"
        >
          Terms & conditions & cancellation policy →
        </Link>
      </div>

      {/* Secondary Links */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-paper-line pt-3">
        <a href="#dates" className="link-arrow !text-[0.75rem]">
          See every date <Icon name="arrowDown" size={14} />
        </a>
        <Link href={`/enquire/?trip=${trip.slug}`} className="link-arrow !text-[0.75rem]">
          Ask a question <Icon name="arrow" size={14} />
        </Link>
      </div>
    </div>
  );
}

/** Mobile sticky action bar: price · next date · seats · CTA in the thumb zone. */
export function ActionBar({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const own = isOwnWay(trip);
  const next = nextDeparture(trip, own ? undefined : origin);
  const price = priceFrom(trip, own ? undefined : origin);
  return (
    <div className="action-bar border-t border-night-line bg-night-900/95 text-ivory backdrop-blur-md lg:hidden">
      <div className="wrap flex items-center justify-between gap-4 py-3">
        <div className="min-w-0">
          <p className="tnum truncate text-[1rem] font-semibold">
            {price ? `From ${rupees(price)}` : "—"}
          </p>
          <p className="tnum truncate text-[0.75rem] text-ivory-muted">
            {next ? `${dateRange(next.departure.start, next.departure.end)} · ${next.origin.seatsAvailable} seats` : "No date from your city"}
          </p>
        </div>
        <Link
          href={next ? bookHref(trip.slug, next.departure.id, next.origin.city) : `/enquire/?trip=${trip.slug}`}
          className="btn btn-primary-night !min-h-11 flex-none !px-4"
        >
          {next ? "Reserve" : "Enquire"}
        </Link>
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

  useEffect(() => {
    const checkLg = () => setIsLg(window.innerWidth >= 1024);
    checkLg();
    window.addEventListener("resize", checkLg);
    return () => window.removeEventListener("resize", checkLg);
  }, []);

  // Track header visibility matching SiteHeader scroll logic (throttled with RAF)
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const y = window.scrollY;
          if (y < 160) {
            setHeaderVisible(true);
          } else if (y > last + 6) {
            setHeaderVisible(false);
          } else if (y < last - 6) {
            setHeaderVisible(true);
          }
          last = y;
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Track active section on scroll (throttled with RAF)
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const offset = headerVisible ? (isLg ? 130 : 120) : 70;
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

  // Keep active tab in view horizontally on mobile
  useEffect(() => {
    const link = linksRef.current[activeId];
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
  }, [activeId]);

  const scrollTo = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      e.preventDefault();
      const el = document.getElementById(id);
      if (!el) return;
      const navHeight = 48;
      const headerHeight = headerVisible ? (isLg ? 72 : 64) : 0;
      const targetY = el.getBoundingClientRect().top + window.scrollY - (headerHeight + navHeight + 16);

      const lenis = getLenis();
      if (lenis) {
        lenis.scrollTo(targetY, { duration: 0.9 });
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    },
    [headerVisible, isLg]
  );

  const topOffset = headerVisible ? (isLg ? "72px" : "64px") : "0px";

  return (
    <nav
      ref={navRef}
      aria-label="On this page"
      style={{ top: topOffset }}
      className="surface-paper sticky z-30 border-b border-paper-line bg-paper-50/95 backdrop-blur-md transition-[top] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
    >
      <div data-nav-scroll className="wrap no-scrollbar flex gap-1 overflow-x-auto">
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
              {isActive ? (
                <span
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-brass z-10"
                  aria-hidden="true"
                />
              ) : null}
            </a>
          );
        })}
      </div>
    </nav>
  );
}

