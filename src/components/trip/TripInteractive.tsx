"use client";

import { POLICY_SUMMARY } from "@/lib/cancellation-policy";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLivePackages } from "@/lib/use-live-packages";
import { useOrigin } from "@/components/origin/OriginContext";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { originName } from "@/data/origins";
import { isOwnWay, nextDeparture, tripPath, upcomingDepartures } from "@/data/queries";
import type { Departure, Destination, OriginCity, Trip } from "@/data/types";
import { rupees } from "@/lib/format";
import { dateSpan, firstDayAway, holidayWithin, leaveDays, leavesOn } from "@/lib/leave";
import { absoluteUrl } from "@/lib/site";
import { TripFavouriteButton } from "./TripFavouriteButton";
import { TripShareButton } from "./TripShareButton";

/** Deep link into the booking flow with a departure, city, and guests chosen. */
export function bookHref(slug: string, dep: string, from: string, guests = 2, rooms = 1) {
  return `/book/${slug}/?dep=${encodeURIComponent(dep)}&from=${encodeURIComponent(from)}&guests=${guests}&rooms=${rooms}`;
}

/** `?dep=&guests=` carried over from home or search, applied after hydration. */
function useSearchPreset(trip: Trip) {
  const [preset, setPreset] = useState<{ dep?: string; guests: number }>({ guests: 2 });
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const guests = Number.parseInt(sp.get("guests") ?? "", 10);
    const dep = sp.get("dep");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
    setPreset({
      guests: Number.isFinite(guests) && guests >= 1 && guests <= 10 ? guests : 2,
      dep: dep && trip.departures.some((d) => d.id === dep) ? dep : undefined,
    });
  }, [trip.departures]);
  return preset;
}

type Live = ReturnType<typeof useLivePackages>["liveBySlug"];

/** A departure as it applies to the visitor's city, with live seats when loaded. */
function departureFor(trip: Trip, departure: Departure, city: OriginCity, liveBySlug: Live) {
  const o = departure.origins.find((x) => x.city === city) ?? departure.origins[0];
  const key = `${trip.slug}--${departure.id}--${o.city}`;
  const seats = liveBySlug && key in liveBySlug ? liveBySlug[key].seatsLeft : o.seatsAvailable;
  const full = o.status === "full" || o.status === "closed" || seats < 1;
  const depart = trip.transit?.[o.city]?.[0]?.depart;
  const away = firstDayAway(departure.start, depart);
  return { departure, o, seats, full, leave: leaveDays(away, departure.end), holiday: holidayWithin(away, departure.end), on: leavesOn(departure.start, depart) };
}

const leaveText = (n: number) => (n === 0 ? "No leave needed" : `${n} ${n === 1 ? "day" : "days"} of leave`);

/** "From Mumbai on Thu 11 Feb, 5 days of leave": the day is there when they leave before the trip's first date. */
function LeaveLine({ own, d }: { own: boolean; d: { o: { city: OriginCity }; on: string | null; leave: number; holiday: string | null } }) {
  const over = d.holiday ? `, over ${d.holiday}` : "";
  if (own) return `${leaveText(d.leave)}${over}`;
  return (
    <>
      From {originName(d.o.city)}
      {d.on ? ` on ${d.on}` : ""}, <span className="inline-block">{leaveText(d.leave).toLowerCase()}{over}</span>
    </>
  );
}

/** The departure this page is about: the one in the address, else the next from the visitor's city. */
function useChosen(trip: Trip) {
  const { origin } = useOrigin();
  const { liveBySlug } = useLivePackages(450);
  const preset = useSearchPreset(trip);
  const own = isOwnWay(trip);
  const deps = upcomingDepartures(trip);
  const nextId = preset.dep ?? (nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip))?.departure.id;
  const departure = deps.find((d) => d.id === nextId) ?? deps[0];
  const chosen = departure ? departureFor(trip, departure, origin, liveBySlug) : null;
  const href = chosen && !chosen.full ? bookHref(trip.slug, chosen.departure.id, chosen.o.city, preset.guests) : `/enquire/?trip=${trip.slug}`;
  return { origin, liveBySlug, preset, own, deps, chosen, href };
}

/** On the cover: when, how much leave, the price, and the way to the dates. */
export function TripCoverFacts({ trip, photoCount }: { trip: Trip; photoCount: number }) {
  const { chosen, own } = useChosen(trip);
  return (
    <div className="grid gap-5 lg:flex lg:items-end lg:justify-between lg:gap-12">
      {chosen ? (
        <p className="text-base leading-snug text-ivory lg:text-lg">
          <span className="font-semibold">{dateSpan(chosen.departure.start, chosen.departure.end)}</span>
          {/* Two lines on phones whenever a holiday or an earlier day is named, so nothing moves when their city loads. */}
          <span className={`block text-ivory/85 ${(chosen.holiday || chosen.on) && !own ? "min-h-[2lh] sm:min-h-0" : ""}`}>
            <LeaveLine own={own} d={chosen} />
          </span>
        </p>
      ) : (
        <p className="text-base text-ivory lg:text-lg">New dates are being fixed.</p>
      )}
      <div className="flex items-center justify-between gap-3 min-[360px]:gap-5 lg:flex-none lg:justify-end lg:gap-7">
        {chosen ? (
          <p className="leading-tight">
            <span className="tnum block text-2xl font-bold tracking-[-0.02em] text-ivory lg:text-3xl">{rupees(chosen.o.pricePerPerson)}</span>
            <span className="text-sm text-ivory/85">per person</span>
          </p>
        ) : null}
        <div className="flex items-center gap-2 min-[360px]:gap-2.5">
          {photoCount > 1 ? <OpenPhotos count={photoCount} /> : null}
          <a
            href={chosen ? "#dates" : `/enquire/?trip=${trip.slug}`}
            className="inline-flex min-h-13 items-center whitespace-nowrap rounded-full bg-crimson px-4 min-[360px]:px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep lg:min-h-14 lg:px-8"
          >
            {chosen ? "Pick a date" : "Tell me when"}
          </a>
        </div>
      </div>
    </div>
  );
}

/** Opens the full-screen viewer that lives with the photo strip further down. */
export const OPEN_PHOTOS = "oxd-open-trip-photos";
function OpenPhotos({ count }: { count: number }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_PHOTOS))}
      aria-label={`See all ${count} photos`}
      className="inline-flex min-h-13 min-w-13 cursor-pointer items-center justify-center gap-2 rounded-full bg-ivory/20 px-3.5 text-base font-semibold text-ivory transition-colors hover:bg-ivory/30 lg:min-h-14 lg:px-6"
    >
      <HouseIcon name="photos" size={22} />
      <span>
        {count}
        <span className="hidden lg:inline"> photos</span>
      </span>
    </button>
  );
}

/** Beside the page on wide screens: the price, the date it is for, and Reserve. */
export function TripPriceCard({ trip, destination }: { trip: Trip; destination: Destination }) {
  const { chosen, own, deps, href } = useChosen(trip);
  return (
    <div className="grid gap-5 rounded-[32px] bg-sky-soft p-7">
      {chosen ? (
        <>
          <p className="leading-tight text-ink-soft">
            <span className="tnum block text-[2.5rem] font-bold leading-none tracking-[-0.035em] text-ink">{rupees(chosen.o.pricePerPerson)}</span>
            <span className="mt-1.5 block text-base">per person, twin share</span>
          </p>
          <p className="text-base leading-snug text-ink">
            <span className="block font-semibold">{dateSpan(chosen.departure.start, chosen.departure.end)}</span>
            <span className="block text-ink-soft">
              <LeaveLine own={own} d={chosen} />
            </span>
            {deps.length > 1 ? (
              <a href="#dates" className="mt-1 inline-flex min-h-8 items-center font-semibold underline underline-offset-4">
                {deps.length - 1} other {deps.length === 2 ? "date" : "dates"}
              </a>
            ) : null}
          </p>
        </>
      ) : (
        <p className="text-xl font-bold tracking-[-0.02em] text-ink">New dates are being fixed.</p>
      )}
      <Link href={href} className="inline-flex min-h-14 items-center justify-center rounded-full bg-crimson px-6 text-lg font-semibold text-white transition-colors hover:bg-crimson-deep">
        {!chosen ? "Tell me when" : chosen.full ? "Join the waitlist" : "Reserve"}
      </Link>
      <div className="grid grid-cols-2 gap-2.5">
        <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="block" />
        <TripShareButton trip={trip} destination={destination} variant="block" />
      </div>
      <p className="text-[0.9375rem] leading-snug text-ink-soft">
        {POLICY_SUMMARY}.{" "}
        <Link href={`/enquire/?trip=${trip.slug}`} className="font-semibold text-ink underline underline-offset-4">
          Ask us anything
        </Link>
      </p>
    </div>
  );
}

const FIRST_DATES = 4;

/** Every open date as a row: when, the leave it takes, seats and price. A tap goes to checkout with it chosen. */
export function TripDates({ trip }: { trip: Trip }) {
  const { origin, liveBySlug, preset, own, deps, chosen } = useChosen(trip);
  const least = !own && chosen ? chosen.o.minSeats : 0;
  const [all, setAll] = useState(false);

  if (deps.length === 0) {
    return (
      <div className="grid justify-items-start gap-3 rounded-[28px] bg-honey-soft px-6 py-7">
        <p className="max-w-[44ch] text-base text-ink">No dates are open right now. Tell us when you&rsquo;d like to go, and we&rsquo;ll write as soon as one opens.</p>
        <Link href={`/enquire/?trip=${trip.slug}`} className="btn btn-crimson">Tell us when</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <ul className="border-t border-paper-line/70">
        {(all ? deps : deps.slice(0, FIRST_DATES)).map((d) => {
          const dep = departureFor(trip, d, origin, liveBySlug);
          const { o, seats, full } = dep;
          return (
            <li key={d.id} className="border-b border-paper-line/70">
              <Link
                href={full ? `/enquire/?trip=${trip.slug}` : bookHref(trip.slug, d.id, o.city, preset.guests)}
                className="group -mx-3 flex min-h-[5.25rem] items-center gap-4 rounded-2xl px-3 py-3.5 transition-colors hover:bg-paper-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold leading-snug tracking-[-0.01em] text-ink">
                    {dateSpan(d.start, d.end)} {d.start.slice(0, 4)}
                  </span>
                  <span className="block text-base leading-snug text-ink-muted">
                    <LeaveLine own={own} d={dep} />
                  </span>
                  <span className="block text-base leading-snug text-ink-muted">
                    {full ? (
                      "Full. Join the waitlist"
                    ) : liveBySlug ? (
                      `${seats} ${seats === 1 ? "seat" : "seats"} left`
                    ) : (
                      <span aria-label="Checking seats" className="inline-block h-[0.8em] w-[5.6em] translate-y-[0.1em] animate-pulse rounded-full bg-paper-line motion-reduce:animate-none" />
                    )}
                  </span>
                </span>
                <span className={`tnum flex-none text-lg font-semibold ${full ? "text-ink-muted" : "text-ink"}`}>{rupees(o.pricePerPerson)}</span>
                <HouseIcon name="chevronRight" size={20} className="flex-none text-ink-muted transition-transform duration-base ease-emphasis group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
            </li>
          );
        })}
      </ul>
      {deps.length > FIRST_DATES ? (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          aria-expanded={all}
          className="inline-flex min-h-12 cursor-pointer items-center gap-2 justify-self-start rounded-full bg-paper-100 pl-6 pr-5 text-base font-semibold text-ink transition-colors hover:bg-paper-line"
        >
          {all ? "Show fewer" : `Show ${deps.length - FIRST_DATES} more`}
          <HouseIcon name="chevronDown" size={18} className={`transition-transform duration-base ease-emphasis ${all ? "rotate-180" : ""}`} />
        </button>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-[0.9375rem] text-ink-muted">
        <span className="max-w-[52ch] leading-snug">
          Prices are per person, twin share.
          {least > 1 && chosen ? ` A date runs once ${least} people from ${originName(chosen.o.city)} have booked. If they haven’t, we tell you at least 7 days before, and move you onto another city’s transport at our cost or refund you in full.` : ""}
        </span>
        <CalendarButton trip={trip} url={absoluteUrl(tripPath(trip))} />
      </div>
    </div>
  );
}

/** Phones: price and Reserve stay in reach once the cover, which has its own button, has scrolled away. */
export function MobileBookingBar({ trip }: { trip: Trip }) {
  const { chosen, href } = useChosen(trip);
  const [away, setAway] = useState(true);
  useEffect(() => {
    const cover = document.getElementById("trip-cover");
    if (!cover || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setAway(e.isIntersecting), { rootMargin: "-45% 0px 0px 0px" });
    io.observe(cover);
    return () => io.disconnect();
  }, []);
  return (
    <div
      data-away={away}
      inert={away || undefined}
      className="oxd-paybar fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 bg-paper-0 px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3.5 shadow-[0_-6px_24px_rgb(39_38_45/0.1)] md:px-8 lg:hidden"
    >
      <p className="min-w-0 leading-tight">
        <span className="tnum block text-xl font-bold tracking-[-0.02em] text-ink">{chosen ? rupees(chosen.o.pricePerPerson) : "Dates soon"}</span>
        <span className="block truncate text-sm text-ink-muted">{chosen ? dateSpan(chosen.departure.start, chosen.departure.end) : "Tell us when suits you"}</span>
      </p>
      <Link href={href} className="inline-flex min-h-12 flex-none items-center rounded-full bg-crimson px-7 text-base font-semibold text-white transition-colors hover:bg-crimson-deep">
        {!chosen ? "Tell us when" : chosen.full ? "Join waitlist" : "Reserve"}
      </Link>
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
      "PRODID:-//One X Destiny//Trip//EN",
      "BEGIN:VEVENT",
      `UID:${next.departure.id}@onexdestiny.com`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${d(next.departure.start)}`,
      `DTEND;VALUE=DATE:${d(next.departure.end, 1)}`,
      `SUMMARY:${trip.name} with One X Destiny`,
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
      className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-ink underline-offset-4 hover:underline"
    >
      <HouseIcon name="calendar" size={18} /> Add the next date to my calendar
    </button>
  );
}

/** Shows the lead paragraph; the rest stays in the HTML until asked for. */
export function ReadMore({ lead, children }: { lead: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-4 text-[1.0625rem] leading-relaxed text-ink-soft lg:text-lg">
      {lead}
      {/* Kept in the HTML while closed so the full text is still indexed. */}
      <div className={open ? "grid gap-4" : "hidden"}>
        {children}
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="min-h-11 cursor-pointer justify-self-start text-base font-semibold text-ink underline underline-offset-4"
      >
        {open ? "Read less" : "Read more"}
      </button>
    </div>
  );
}
