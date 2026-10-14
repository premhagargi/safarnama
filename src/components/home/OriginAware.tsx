"use client";

/**
 * Small client islands on the homepage that re-read the visitor's origin.
 * Everything else on the page is server-rendered.
 */
import Link from "next/link";
import { useOrigin } from "@/components/origin/OriginContext";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { TripCard } from "@/components/trip/TripCard";
import { allTrips, departsFrom, nextDeparture, tripPath, tripsByType } from "@/data/queries";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import type { TripType } from "@/data/types";
import { dateRange } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";

function soonest(type?: TripType, origin?: Parameters<typeof nextDeparture>[1]) {
  const pool = type ? tripsByType(type) : allTrips();
  return pool
    .map((t) => ({ t, n: nextDeparture(t, origin) }))
    .filter((x) => x.n)
    .sort((a, b) => a.n!.departure.start.localeCompare(b.n!.departure.start))[0];
}

/** Hero line: "Next from Bengaluru: Hyderabad · 13–16 NOV · 14 seats available". */
export function NextFromLine() {
  const { origin } = useOrigin();
  const s = soonest("tour", origin) ?? soonest(undefined, origin);
  if (!s) {
    return (
      <p className="text-[0.9375rem] text-ivory-muted">
        Nothing leaves from {originName(origin)} this month.{" "}
        <Link href="#first-word" className="underline underline-offset-4 hover:text-ivory">
          Get first word
        </Link>{" "}
        when something does.
      </p>
    );
  }
  const dest = getDestination(s.t.destination);
  return (
    <Link href={tripPath(s.t)} className="group inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] text-ivory-muted hover:text-ivory">
      <span className="t-meta text-champagne">Next from {originName(origin)}</span>
      <span className="text-ivory">{dest.city}</span>
      <span aria-hidden className="text-champagne">·</span>
      <span className="tnum">{dateRange(s.n!.departure.start, s.n!.departure.end)}</span>
      <span aria-hidden className="text-champagne">·</span>
      <span className="tnum">{s.n!.origin.seatsAvailable} seats available</span>
      <Icon name="arrow" size={16} className="transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

/** The next departure line inside each of the two doors. */
export function DoorNext({ type }: { type: TripType }) {
  const { origin } = useOrigin();
  const s = soonest(type, origin);
  if (!s) return <span className="text-ivory-muted">No departures from {originName(origin)} yet</span>;
  const dest = getDestination(s.t.destination);
  return (
    <span className="tnum">
      Next: {dest.city} · {dateRange(s.n!.departure.start, s.n!.departure.end)}
    </span>
  );
}

/** "Leaving soon" rail for the chosen origin. */
export function LeavingSoon() {
  const { origin } = useOrigin();
  const list = allTrips()
    .filter((t) => departsFrom(t, origin))
    .map((t) => ({ t, n: nextDeparture(t, origin) }))
    .sort((a, b) => (a.n?.departure.start ?? "9").localeCompare(b.n?.departure.start ?? "9"));

  return (
    <div className="grid gap-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="grid gap-4">
          <p className="t-meta text-brass">Leaving soon</p>
          <h2 className="t-display-m">
            From {originName(origin)}, <em className="font-normal italic">in order</em>.
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <OriginPicker tone="paper" />
          <Link href={`/from/${origin}/`} className="link-arrow">
            All trips from {originName(origin)} <Icon name="arrow" size={16} />
          </Link>
        </div>
      </div>
      {list.length ? (
        <div className="rail" role="list" aria-label={`Trips leaving from ${originName(origin)}`}>
          {list.map(({ t }) => (
            <div role="listitem" key={t.slug}>
              <TripCard trip={t} origin={origin} />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-ink-muted">Nothing leaves from {originName(origin)} yet.</p>
      )}
    </div>
  );
}
