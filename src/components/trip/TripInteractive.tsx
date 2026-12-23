"use client";

import { POLICY_SUMMARY } from "@/lib/cancellation-policy";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLivePackages } from "@/lib/use-live-packages";
import { useOrigin } from "@/components/origin/OriginContext";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { originName } from "@/data/origins";
import { isOwnWay, nextDeparture, tripPath, upcomingDepartures } from "@/data/queries";
import type { Departure, Destination, OriginCity, Trip } from "@/data/types";
import { monthLabel, rupees } from "@/lib/format";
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
  const { liveBySlug, error: seatsUnknown } = useLivePackages(450);
  const preset = useSearchPreset(trip);
  const own = isOwnWay(trip);
  const deps = upcomingDepartures(trip);
  const nextId = preset.dep ?? (nextDeparture(trip, own ? undefined : origin) ?? nextDeparture(trip))?.departure.id;
  const departure = deps.find((d) => d.id === nextId) ?? deps[0];
  const chosen = departure ? departureFor(trip, departure, origin, liveBySlug) : null;
  const href = chosen && !chosen.full ? bookHref(trip.slug, chosen.departure.id, chosen.o.city, preset.guests) : `/enquire/?trip=${trip.slug}`;
  return { origin, liveBySlug, seatsUnknown, preset, own, deps, chosen, href };
}

/** Straight under the photo: the three things people check first, then the next dates and what protects a booking. */
export function TripGlance({ trip }: { trip: Trip }) {
  const { chosen, own, deps } = useChosen(trip);
  const last = deps.at(-1);
  const facts: { label: string; value: React.ReactNode }[] = [
    { label: `${trip.nights} nights`, value: `${trip.days} days` },
    ...(chosen ? [{ label: chosen.leave === 0 ? "of leave needed" : "of leave", value: <span className="text-crimson">{chosen.leave === 0 ? "None" : `${chosen.leave} ${chosen.leave === 1 ? "day" : "days"}`}</span> }] : []),
    own ? { label: "how you get there", value: "Your own way" } : { label: "where you start", value: <OriginPicker look="value" tone="paper" shown={chosen ? originName(chosen.o.city) : undefined} /> },
  ];
  return (
    <div className="grid gap-1 lg:gap-3">
      <dl className="flex justify-between gap-3 pb-4 lg:justify-start lg:gap-14 lg:pb-5">
        {facts.map((f) => (
          <div key={f.label} className="flex min-w-0 flex-col-reverse justify-end">
            <dt className="text-[0.9375rem] leading-snug text-ink-muted lg:text-base">{f.label}</dt>
            <dd className="flex min-h-8 items-center whitespace-nowrap text-xl font-bold tracking-[-0.025em] text-ink lg:text-[1.75rem]">{f.value}</dd>
          </div>
        ))}
      </dl>
      <ul className="border-t border-paper-line/70 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:border-t-0">
        {chosen && last ? (
          <GlanceRow
            href="#dates"
            icon="calendar"
            title={deps.length === 1 ? "One date open" : `${deps.length} dates until ${monthLabel(last.start.slice(0, 7))}`}
            line={`Next is ${dateSpan(chosen.departure.start, chosen.departure.end, false)}${chosen.on && !own ? `, you leave ${chosen.on}` : ""}`}
          />
        ) : (
          <GlanceRow href={`/enquire/?trip=${trip.slug}`} icon="calendar" title="New dates are being fixed" line="Tell us when suits you" />
        )}
        <GlanceRow href="/policies/cancellation/" icon="shield" title="Full refund if we cancel" line="Or move to another date, you choose" />
      </ul>
    </div>
  );
}

function GlanceRow({ href, icon, title, line }: { href: string; icon: HouseIconName; title: string; line: string }) {
  return (
    <li className="border-b border-paper-line/70">
      <Link href={href} className="group flex min-h-[4.25rem] items-center gap-4 py-2.5">
        <HouseIcon name={icon} size={24} className="flex-none text-crimson" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug text-ink underline-offset-4 group-hover:underline">{title}</span>
          <span className="block text-[0.9375rem] leading-snug text-ink-muted">{line}</span>
        </span>
        <HouseIcon name="chevronRight" size={18} className="flex-none text-ink-muted" />
      </Link>
    </li>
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
            <span data-move={`price:${trip.slug}`} className="tnum block w-fit text-[2.5rem] font-bold leading-none tracking-[-0.035em] text-ink">{rupees(chosen.o.pricePerPerson)}</span>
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
  const { origin, liveBySlug, seatsUnknown, preset, own, deps, chosen } = useChosen(trip);
  const least = !own && chosen ? chosen.o.minSeats : 0;
  const [all, setAll] = useState(false);
  const thisYear = String(new Date().getFullYear());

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
                    {dateSpan(d.start, d.end)}{d.start.slice(0, 4) === thisYear ? "" : ` ${d.start.slice(0, 4)}`}
                  </span>
                  {own ? null : (
                    <span className="block text-[0.9375rem] leading-snug text-ink-soft">
                      {dep.on ? `Leave ${originName(o.city)} ${dep.on}` : `From ${originName(o.city)}`}
                    </span>
                  )}
                  <span className="block text-[0.9375rem] leading-snug text-ink-soft">
                    {leaveText(dep.leave)}{dep.holiday ? `, over ${dep.holiday}` : ""}
                  </span>
                </span>
                <span className="flex-none text-right">
                  <span className={`tnum block text-lg font-semibold leading-snug ${full ? "text-ink-muted" : "text-ink"}`}>{rupees(o.pricePerPerson)}</span>
                  <span className={`block text-[0.9375rem] leading-snug ${!full && liveBySlug && seats <= 4 ? "font-semibold text-crimson" : "text-ink-soft"}`}>
                    {full ? (
                      "Full"
                    ) : liveBySlug ? (
                      `${seats} ${seats === 1 ? "seat" : "seats"} left`
                    ) : seatsUnknown ? (
                      "Seats at next step"
                    ) : (
                      <span aria-label="Checking seats" className="inline-block h-[0.8em] w-[5.2em] translate-y-[0.1em] animate-pulse rounded-full bg-paper-line motion-reduce:animate-none" />
                    )}
                  </span>
                  {full ? <span className="block text-[0.9375rem] font-semibold leading-snug text-ink underline underline-offset-4">Join the waitlist</span> : null}
                </span>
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

/** Phones: the price, the next date, a way to ask, and Reserve, always in reach. */
export function MobileBookingBar({ trip }: { trip: Trip }) {
  const { chosen, href } = useChosen(trip);
  return (
    <div className="trip-paybar fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-paper-line/70 bg-paper-0 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:px-8 lg:hidden">
      <p className="min-w-0 flex-1 leading-tight">
        <span className="block whitespace-nowrap text-ink">
          <span data-move={`price:${trip.slug}`} className="tnum inline-block text-xl font-bold tracking-[-0.02em]">{chosen ? rupees(chosen.o.pricePerPerson) : "Dates soon"}</span>
          {chosen ? <span className="hidden text-sm text-ink-muted min-[375px]:inline"> a person</span> : null}
        </span>
        <span data-move={`dates:${trip.slug}`} className="block w-fit max-w-full truncate text-sm text-ink-muted">{chosen ? dateSpan(chosen.departure.start, chosen.departure.end, false) : "Tell us when suits you"}</span>
      </p>
      {chosen ? (
        <Link href={`/enquire/?trip=${trip.slug}`} aria-label="Ask us about this trip" className="grid h-12 w-12 flex-none place-items-center rounded-full bg-paper-100 text-ink transition-colors hover:bg-paper-line">
          <HouseIcon name="message" size={22} />
        </Link>
      ) : null}
      <Link href={href} className="inline-flex min-h-12 flex-none items-center rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep min-[375px]:px-7">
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
        className="-mt-2 min-h-11 cursor-pointer justify-self-start text-base font-semibold text-ink underline underline-offset-4"
      >
        {open ? "Read less" : "Read more"}
      </button>
    </div>
  );
}
