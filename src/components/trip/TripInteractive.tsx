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

/** Deep link into the booking flow with a departure and city already chosen. */
export function bookHref(slug: string, dep: string, from: string) {
  return `/book/${slug}/?dep=${encodeURIComponent(dep)}&from=${encodeURIComponent(from)}`;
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

/** Public: next date + seats. Unlocked: every date × origin with exact prices. */
export function DatesAndPrices({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const { unlocked } = useUnlock();
  const own = isOwnWay(trip);
  const next = nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip);

  if (!unlocked) {
    return (
      <div className="grid gap-4 border border-paper-line bg-paper-0 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
        {next ? (
          <div className="grid gap-1">
            <p className="t-meta text-ink-muted">{own ? "Next dates" : `Next from ${originName(next.origin.city)}`}</p>
            <p className="tnum text-[1.375rem] font-semibold">
              {dateRange(next.departure.start, next.departure.end)} {year(next.departure.start)}
            </p>
            <p className="tnum text-ink-muted">
              {next.origin.seatsAvailable} seats available · <StatusText o={next.origin} />
            </p>
          </div>
        ) : (
          <p>No open dates right now.</p>
        )}
        <Placeholder show={trip.provisional} label="Sample dates" />
      </div>
    );
  }

  const deps = upcomingDepartures(trip);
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

/** Desktop sticky booking panel. */
export function BookingPanel({ trip }: { trip: Trip }) {
  const { origin } = useOrigin();
  const own = isOwnWay(trip);
  const next = nextDeparture(trip, own ? undefined : origin);
  const price = priceFrom(trip, own ? undefined : origin);
  return (
    <div className="grid gap-5 border border-paper-line bg-paper-0 p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="t-meta text-ink-muted">From, per person</p>
          <p className="tnum mt-1 text-[2.25rem] font-light leading-none tracking-[-0.02em]">{price ? rupees(price) : "—"}</p>
        </div>
        <Placeholder show={trip.provisional} />
      </div>
      {!own ? <OriginPicker tone="paper" /> : null}
      <div className="border-t border-paper-line pt-4">
        {next ? (
          <>
            <p className="t-meta text-ink-muted">Next date</p>
            <p className="tnum mt-1 font-semibold">
              {dateRange(next.departure.start, next.departure.end)} {year(next.departure.start)}
            </p>
            <p className="tnum text-[0.875rem] text-ink-muted">{next.origin.seatsAvailable} seats available</p>
          </>
        ) : (
          <p className="text-[0.9375rem] text-ink-muted">Nothing leaves from {originName(origin)} yet. Try another city.</p>
        )}
      </div>
      {next ? (
        <Link href={bookHref(trip.slug, next.departure.id, next.origin.city)} className="btn btn-primary-paper w-full text-center" aria-describedby="booking-note">
          Reserve your seat
        </Link>
      ) : (
        <Link href={`/enquire/?trip=${trip.slug}`} className="btn btn-primary-paper w-full text-center">
          Ask about dates
        </Link>
      )}
      <p id="booking-note" className="-mt-2 text-[0.8125rem] text-ink-muted">
        Pay online. Seats are held for 15 minutes while you finish.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href="#dates" className="link-arrow">
          See every date <Icon name="arrowDown" size={15} />
        </a>
        <Link href={`/enquire/?trip=${trip.slug}`} className="link-arrow">
          Ask a question <Icon name="arrow" size={15} />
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

