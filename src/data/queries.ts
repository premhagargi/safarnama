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

export function upcomingDepartures(t: Trip, city?: OriginCity): Departure[] {
  const list = [...t.departures].sort((a, b) => a.start.localeCompare(b.start));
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

export function priceFrom(t: Trip, city?: OriginCity): number {
  const prices: number[] = [];
  t.departures.forEach((d) =>
    d.origins.forEach((o) => {
      if (!city || isOwnWay(t) || o.city === city) prices.push(o.pricePerPerson);
    })
  );
  return prices.length ? Math.min(...prices) : 0;
}

export function departureMonths(t: Trip): string[] {
  return [...new Set(t.departures.map((d) => d.start.slice(0, 7)))];
}

export function allDepartureMonths(): string[] {
  return [...new Set(TRIPS.flatMap(departureMonths))].sort();
}

export function destinationsWithTrips() {
  return DESTINATIONS.filter((d) => TRIPS.some((t) => t.destination === d.slug)).sort((a, b) =>
    a.number.localeCompare(b.number)
  );
}

export function destinationFor(t: Trip) {
  return getDestination(t.destination);
}

/** Feature trip for the homepage: the first Tour (plan: Hyderabad launches first). */
export function featureTrip(): Trip {
  return getTrip("hyderabad-old-city");
}
