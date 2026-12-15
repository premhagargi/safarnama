/**
 * Read helpers over the static data. Pages call these, never the raw arrays,
 * so swapping src/data/*.ts for API calls later touches one file.
 */
import { TRIPS } from "./trips";
import { DESTINATIONS, getDestination } from "./destinations";
import type { Departure, DepartureOrigin, OriginCity, Trip, TripType } from "./types";

export const allTrips = (): Trip[] => TRIPS;

export function tripsByType(type: TripType): Trip[] {
  return TRIPS.filter((t) => t.type === type);
}

export function getTrip(slug: string): Trip {
  const t = TRIPS.find((x) => x.slug === slug);
  if (!t) throw new Error(`Unknown trip ${slug}`);
  return t;
}

export function tripPath(t: Pick<Trip, "type" | "slug">): string {
  return `/${t.type === "tour" ? "tours" : "vacations"}/${t.slug}/`;
}

export function tripsForDestination(dest: string): Trip[] {
  return TRIPS.filter((t) => t.destination === dest);
}

/** A trip "makes its own way" when it has no transit legs (stay-led Vacations). */
export function isOwnWay(t: Trip): boolean {
  return t.transit === null;
}

/** Does this trip depart from the given city? Own-way trips are open to everyone. */
export function departsFrom(t: Trip, city: OriginCity): boolean {
  if (isOwnWay(t)) return true;
  return t.departures.some((d) => d.origins.some((o) => o.city === city));
}

export function originsForTrip(t: Trip): OriginCity[] {
  const set = new Set<OriginCity>();
  t.departures.forEach((d) => d.origins.forEach((o) => set.add(o.city)));
  return [...set];
}

/** Origin row for a departure: own-way trips use their single row for every city. */
export function originRow(t: Trip, d: Departure, city: OriginCity): DepartureOrigin | undefined {
  if (isOwnWay(t)) return d.origins[0];
  return d.origins.find((o) => o.city === city);
}

/** Today in India as YYYY-MM-DD. Trip dates are India dates. */
export function todayInIndia(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/**
 * Departures a guest can still book, soonest first. One that starts today has already left,
 * the same rule the bookings API enforces, so the page never offers a date checkout refuses.
 */
export function upcomingDepartures(t: Trip, city?: OriginCity): Departure[] {
  const today = todayInIndia();
  const list = t.departures.filter((d) => d.start > today).sort((a, b) => a.start.localeCompare(b.start));
  if (!city) return list;
  return list.filter((d) => !!originRow(t, d, city));
}

export interface NextDeparture {
  departure: Departure;
  origin: DepartureOrigin;
}

/** Next bookable (open/confirmed) departure, optionally for one origin. */
export function nextDeparture(t: Trip, city?: OriginCity): NextDeparture | null {
  for (const d of upcomingDepartures(t)) {
    const rows = city ? [originRow(t, d, city)].filter(Boolean) : d.origins;
    const row = (rows as DepartureOrigin[]).find((o) => o.status === "open" || o.status === "confirmed");
    if (row) return { departure: d, origin: row };
  }
  return null;
}

/** Lowest per-person price across the dates a guest can still book (all dates when none are open). */
export function priceFrom(t: Trip, city?: OriginCity): number {
  const prices: number[] = [];
  const upcoming = upcomingDepartures(t);
  (upcoming.length > 0 ? upcoming : t.departures).forEach((d) =>
    d.origins.forEach((o) => {
      if (!city || isOwnWay(t) || o.city === city) prices.push(o.pricePerPerson);
    })
  );
  return prices.length ? Math.min(...prices) : 0;
}

export function departureMonths(t: Trip): string[] {
  return [...new Set(upcomingDepartures(t).map((d) => d.start.slice(0, 7)))];
}

export function allDepartureMonths(): string[] {
  return [...new Set(TRIPS.flatMap(departureMonths))].sort();
}

/** Rank related trips by same trip type first, then price proximity and diversity. */
export function relatedTripsFor(trip: Trip, limit = 4): Trip[] {
  const basePrice = priceFrom(trip);
  return TRIPS.filter((t) => t.slug !== trip.slug)
    .sort((a, b) => {
      const aSameType = a.type === trip.type ? 0 : 1;
      const bSameType = b.type === trip.type ? 0 : 1;
      if (aSameType !== bSameType) return aSameType - bSameType;
      return Math.abs(priceFrom(a) - basePrice) - Math.abs(priceFrom(b) - basePrice);
    })
    .slice(0, limit);
}

export function destinationsWithTrips() {
  return DESTINATIONS.filter((d) => TRIPS.some((t) => t.destination === d.slug)).sort((a, b) =>
    a.number.localeCompare(b.number)
  );
}

export function destinationFor(t: Trip) {
  return getDestination(t.destination);
}

/** Feature trip for the homepage: the flagship Tour. */
export function featureTrip(): Trip {
  return getTrip("spiti-high-desert-circuit");
}
