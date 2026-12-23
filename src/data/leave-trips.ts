import { firstDayAway, leaveDays, leavesOn, holidayWithin } from "@/lib/leave";
import { mediaFor } from "./media";
import { ORIGINS } from "./origins";
import { allTrips, departsFrom, isOwnWay, originRow, tripPath, upcomingDepartures } from "./queries";
import type { OriginCity } from "./types";

/** One trip on the date that costs the least leave from one city. Plain data, so it can cross to the browser. */
export interface LeaveTrip {
  slug: string;
  /** "Jaisalmer" and "Desert Nights", from "Jaisalmer: Desert Nights". */
  place: string;
  tagline: string;
  destination: string;
  type: "tour" | "vacation";
  ownWay: boolean;
  days: number;
  /** Working days away, the day of setting off included when it starts before evening. */
  leave: number;
  holiday: string | null;
  /** The day they leave home, when it is before `start`. */
  leavesOn: string | null;
  start: string;
  end: string;
  price: number;
  /** The place, for the small picture in a list. */
  photo: string | null;
  /** The trip page, opened on this very date. */
  href: string;
}

/** Fewest days of leave first. Between equals, trips that leave from the city come before own-way stays, then the sooner date. */
function byLeave(a: LeaveTrip, b: LeaveTrip): number {
  return a.leave - b.leave || Number(a.ownWay) - Number(b.ownWay) || a.start.localeCompare(b.start) || a.price - b.price;
}

export function leaveTripsFrom(city: OriginCity): LeaveTrip[] {
  return allTrips()
    .filter((t) => departsFrom(t, city))
    .flatMap((t) => {
      const [place, ...rest] = t.name.split(":");
      const dates = upcomingDepartures(t, city).flatMap((d) => {
        const row = originRow(t, d, city);
        if (!row || (row.status !== "open" && row.status !== "confirmed")) return [];
        const depart = t.transit?.[city]?.[0]?.depart;
        const away = firstDayAway(d.start, depart);
        return [
          {
            slug: t.slug,
            place: place.trim(),
            tagline: rest.join(":").trim(),
            destination: t.destination,
            type: t.type,
            ownWay: isOwnWay(t),
            days: t.days,
            leave: leaveDays(away, d.end),
            holiday: holidayWithin(away, d.end),
            leavesOn: leavesOn(d.start, depart),
            start: d.start,
            end: d.end,
            price: row.pricePerPerson,
            photo: mediaFor(t.destination).hero,
            href: `${tripPath(t)}?dep=${encodeURIComponent(d.id)}`,
          } satisfies LeaveTrip,
        ];
      });
      const best = dates.sort(byLeave)[0];
      return best ? [best] : [];
    })
    .sort(byLeave);
}

export type LeaveTripsByCity = Record<OriginCity, LeaveTrip[]>;

export function leaveTripsByCity(): LeaveTripsByCity {
  return Object.fromEntries(ORIGINS.map((o) => [o.slug, leaveTripsFrom(o.slug)])) as LeaveTripsByCity;
}
