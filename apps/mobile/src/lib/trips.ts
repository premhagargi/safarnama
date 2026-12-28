/** Reading the catalogue: dates still open, prices from a city, and what a trip costs in days of leave. */
import type { Catalogue, CatalogueTrip } from "@/data/catalogue-types";
import type { Departure, DepartureOrigin, OriginCity } from "@/data/types";
import { firstDayAway, holidayWithin, leaveDays, setOffAt } from "@/lib/leave";

export type { Catalogue, CatalogueTrip };
export type { Departure, DepartureOrigin, OriginCity };

export const HOME_COUNTRY = new Set(["spiti", "jaisalmer", "udaipur", "varanasi", "kutch", "meghalaya"]);
export const isAbroad = (t: Pick<CatalogueTrip, "destination">) => !HOME_COUNTRY.has(t.destination);

/** "Jaisalmer" and "Desert Nights", from "Jaisalmer: Desert Nights". */
export function splitName(name: string): { place: string; tagline: string } {
  const [place = name, ...rest] = name.split(":");
  return { place: place.trim(), tagline: rest.join(":").trim() };
}

/** Today in India, as YYYY-MM-DD, whatever zone the phone is in. */
export function todayInIndia(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

/** Stays where guests travel by themselves have one price for every city. */
export const isOwnWay = (t: Pick<CatalogueTrip, "transit">) => t.transit === null;

export function rowFor(t: CatalogueTrip, d: Departure, city: OriginCity): DepartureOrigin | undefined {
  return isOwnWay(t) ? d.origins[0] : d.origins.find((o) => o.city === city);
}

/** The bookable name for a trip, a date and a city. Live seats and bookings go by it. */
export const packageSlug = (trip: string, departure: string, city: string) => `${trip}--${departure}--${city}`;

/** Live seats and prices by package slug. */
export type Live = Record<string, { priceFrom: number; seatsLeft: number }>;

export interface OpenDate {
  departure: Departure;
  row: DepartureOrigin;
  slug: string;
  price: number;
  seats: number;
  full: boolean;
  /** Working days away, the day of setting off included when it starts before evening. */
  leave: number;
  holiday: string | null;
  /** When the trip's own transport sets off; null when there is none or it isn't ours. */
  setOff: { date: string; time: string } | null;
}

/** Every date a guest can still book from a city, soonest first. A trip that starts today has already left. */
export function openDates(t: CatalogueTrip, city: OriginCity, live: Live = {}, today = todayInIndia()): OpenDate[] {
  const leg = t.transit?.[city]?.[0]?.depart;
  return t.departures
    .filter((d) => d.start > today)
    .sort((a, b) => a.start.localeCompare(b.start))
    .flatMap((departure) => {
      const row = rowFor(t, departure, city);
      if (!row) return [];
      const slug = packageSlug(t.slug, departure.id, row.city);
      const seats = live[slug]?.seatsLeft ?? row.seatsAvailable;
      const away = firstDayAway(departure.start, leg);
      return [
        {
          departure,
          row,
          slug,
          price: live[slug]?.priceFrom ?? row.pricePerPerson,
          seats,
          full: seats <= 0 || row.status === "full" || row.status === "closed",
          leave: leaveDays(away, departure.end),
          holiday: holidayWithin(away, departure.end),
          setOff: setOffAt(departure.start, leg),
        },
      ];
    });
}

export interface Offer extends OpenDate {
  trip: CatalogueTrip;
}

const ALL_CITIES: OriginCity[] = ["delhi", "mumbai", "bengaluru", "hyderabad", "kolkata"];

/** Cities this trip still has a seat from. The guest's own comes first. Stays reached by yourself count for every city. */
export function openCities(t: CatalogueTrip, mine: OriginCity, live: Live = {}, today = todayInIndia()): OriginCity[] {
  if (isOwnWay(t)) return [mine];
  const open = ALL_CITIES.filter((c) => openDates(t, c, live, today).some((d) => !d.full));
  return open.includes(mine) ? [mine, ...open.filter((c) => c !== mine)] : open;
}

export interface NextOffer extends Offer {
  /** Where this price and date leave from. The guest's own city when the trip goes from there. */
  city: OriginCity;
}

/** The next date a guest can book: from their own city when the trip leaves there, otherwise the soonest from any. */
export function nextOffer(trip: CatalogueTrip, mine: OriginCity, live: Live = {}, today = todayInIndia()): NextOffer | null {
  const from = (city: OriginCity) => openDates(trip, city, live, today).find((d) => !d.full);
  const own = from(mine);
  if (own) return { ...own, trip, city: mine };
  const others = ALL_CITIES.flatMap((city) => {
    const d = from(city);
    return d ? [{ ...d, trip, city }] : [];
  });
  return others.sort((a, b) => a.departure.start.localeCompare(b.departure.start) || a.price - b.price)[0] ?? null;
}

/** Every trip with a seat left, soonest first, as the site lists them. */
export const upcoming = (trips: CatalogueTrip[], mine: OriginCity, live: Live = {}, today = todayInIndia()): NextOffer[] =>
  trips
    .flatMap((t) => nextOffer(t, mine, live, today) ?? [])
    .sort((a, b) => a.departure.start.localeCompare(b.departure.start) || a.trip.name.localeCompare(b.trip.name));

/** Fewest days of leave first; between equals, trips that leave from the city, then the sooner date. */
function byLeave(a: Offer, b: Offer): number {
  return a.leave - b.leave || Number(isOwnWay(a.trip)) - Number(isOwnWay(b.trip)) || a.departure.start.localeCompare(b.departure.start) || a.price - b.price;
}

export interface Filter {
  /** "2027-01", or null for any month. */
  month: string | null;
  where: "all" | "india" | "abroad";
}

/** One offer a trip: the date that costs the least leave from this city, within the filter. */
export function offersFrom(trips: CatalogueTrip[], city: OriginCity, live: Live = {}, filter: Filter = { month: null, where: "all" }, today = todayInIndia()): Offer[] {
  return trips
    .filter((t) => filter.where === "all" || isAbroad(t) === (filter.where === "abroad"))
    .flatMap((trip) => {
      const open = openDates(trip, city, live, today).filter((d) => !d.full && (!filter.month || d.departure.start.startsWith(filter.month)));
      const best = open.map((d) => ({ ...d, trip })).sort(byLeave)[0];
      return best ? [best] : [];
    })
    .sort(byLeave);
}

/** Months that still have a date from this city, soonest first. */
export function monthsFrom(trips: CatalogueTrip[], city: OriginCity, live: Live = {}, today = todayInIndia()): string[] {
  return [...new Set(trips.flatMap((t) => openDates(t, city, live, today).filter((d) => !d.full).map((d) => d.departure.start.slice(0, 7))))].sort();
}

const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "January", with the year once it isn't the next one coming. */
export function monthName(ym: string, today = todayInIndia()): string {
  const [y = "", m = "1"] = ym.split("-");
  const name = MONTH[Number(m) - 1] ?? ym;
  const monthsAhead = (Number(y) - Number(today.slice(0, 4))) * 12 + Number(m) - Number(today.slice(5, 7));
  return monthsAhead >= 12 ? `${name} ${y}` : name;
}

export const leaveText = (n: number) => (n === 0 ? "No leave needed" : `${n} ${n === 1 ? "day" : "days"} of leave`);

/** What else to look at: the same kind of trip first, then the ones closest in price, as the site ranks them. Only trips with a seat left. */
export function relatedTo(trip: CatalogueTrip, trips: CatalogueTrip[], mine: OriginCity, live: Live = {}, today = todayInIndia()): NextOffer[] {
  const all = upcoming(trips, mine, live, today);
  const base = all.find((o) => o.trip.slug === trip.slug)?.price ?? 0;
  return all
    .filter((o) => o.trip.slug !== trip.slug)
    .sort((a, b) => Number(a.trip.type !== trip.type) - Number(b.trip.type !== trip.type) || (base ? Math.abs(a.price - base) - Math.abs(b.price - base) : 0));
}
