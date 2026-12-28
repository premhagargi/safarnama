/** The site's own list rules: what a filter keeps, and in which order. */
import type { OriginCity } from "@/data/types";
import { openDates, openCities, todayInIndia, type CatalogueTrip, type Live, type NextOffer } from "~/lib/trips";

export type Kind = "tour" | "vacation" | "all";
export type Sort = "soonest" | "price-asc" | "price-desc" | "seats";

export interface ListFilter {
  q: string;
  /** Leaving from this city only. Null for any. */
  city: OriginCity | null;
  month: string | null;
  length: "all" | "short" | "long";
  pace: "all" | "Easy" | "Moderate" | "Active";
  /** Search only: the site's five kinds of trip. */
  style: "all" | "tour" | "vacation" | "adventure" | "culture";
  /** Seats needed together. */
  people: number;
  sort: Sort;
}

export const PLAIN: ListFilter = { q: "", city: null, month: null, length: "all", pace: "all", style: "all", people: 1, sort: "soonest" };

export const SORTS: readonly { value: Sort; label: string }[] = [
  { value: "soonest", label: "Next departure" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "seats", label: "Fewest seats left" },
];

export const STYLES: readonly { value: ListFilter["style"]; label: string }[] = [
  { value: "all", label: "Every trip" },
  { value: "tour", label: "Tours" },
  { value: "vacation", label: "Vacations" },
  { value: "adventure", label: "Adventure" },
  { value: "culture", label: "Culture" },
];

/** How many choices are on, for the badge. Words and order don't count. */
export const filterCount = (f: ListFilter) => Number(f.city !== null) + Number(f.month !== null) + Number(f.length !== "all") + Number(f.pace !== "all") + Number(f.style !== "all") + Number(f.people > 1);

function fits(t: CatalogueTrip, f: ListFilter): boolean {
  if (f.length === "short" && t.days > 4) return false;
  if (f.length === "long" && t.days <= 4) return false;
  if (f.pace !== "all" && t.pace !== f.pace) return false;
  if (f.style === "tour" || f.style === "vacation") return t.type === f.style;
  if (f.style === "adventure") return t.pace === "Active";
  if (f.style === "culture") return t.pace !== "Active";
  return true;
}

/** Trips of a kind that fit, each with the date the filter means. */
export function listed(trips: CatalogueTrip[], kind: Kind, f: ListFilter, mine: OriginCity, live: Live = {}, today = todayInIndia()): NextOffer[] {
  const found = trips
    .filter((t) => (kind === "all" || t.type === kind) && fits(t, f))
    .flatMap((trip) => {
      const cities = openCities(trip, f.city ?? mine, live, today);
      if (f.city && !cities.includes(f.city)) return [];
      const fitting = (f.city ? [f.city] : cities).flatMap((city) => {
        const d = openDates(trip, city, live, today).find((x) => !x.full && x.seats >= f.people && (!f.month || x.departure.start.startsWith(f.month)));
        return d ? [{ ...d, trip, city }] : [];
      });
      // From the guest's own city if that fits, otherwise the soonest from any.
      const best = fitting.find((o) => o.city === (f.city ?? mine)) ?? fitting.sort((x, y) => x.departure.start.localeCompare(y.departure.start))[0];
      return best ? [best] : [];
    });
  const soonest = (a: NextOffer, b: NextOffer) => a.departure.start.localeCompare(b.departure.start);
  const order: Record<Sort, (a: NextOffer, b: NextOffer) => number> = {
    soonest,
    "price-asc": (a, b) => a.price - b.price || soonest(a, b),
    "price-desc": (a, b) => b.price - a.price || soonest(a, b),
    seats: (a, b) => a.seats - b.seats || soonest(a, b),
  };
  return found.sort(order[f.sort]);
}

/** Months any of these trips still leaves in. */
export function openMonths(trips: CatalogueTrip[], kind: Kind, mine: OriginCity, live: Live = {}, today = todayInIndia()): string[] {
  const all = trips
    .filter((t) => kind === "all" || t.type === kind)
    .flatMap((t) => openCities(t, mine, live, today).flatMap((c) => openDates(t, c, live, today).filter((d) => !d.full).map((d) => d.departure.start.slice(0, 7))));
  return [...new Set(all)].sort();
}
