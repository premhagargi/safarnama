/**
 * Data model for the static frontend.
 *
 * Shaped after the master plan §9 (Trip → Departure → Departure Origin) so
 * that the real package list — and later the Payload CMS / Postgres API —
 * can replace src/data/*.ts without touching any page or component.
 *
 * Every record carries `provisional: true` until a stakeholder-approved
 * version replaces it. Components show a PLACEHOLDER mark on provisional
 * facts (price, dates, seats) and JSON-LD offers are never emitted for them.
 */

export type OriginCity = "bengaluru" | "mysuru" | "hubballi" | "belagavi" | "mangaluru";

export type TripType = "tour" | "vacation";

export interface Origin {
  slug: OriginCity;
  name: string;
  /** Short, factual line for the "Trips from {city}" page. */
  intro: string;
  /** Nearest origin with departures, used for empty states. */
  fallback: OriginCity;
}

export interface Destination {
  slug: string;
  /** Destination number printed on every card, e.g. "007". */
  number: string;
  city: string;
  region: string;
  /** Display coordinates, e.g. "17.3616° N 78.4747° E". */
  coordinates: string;
  /** Environmental colour used for page tint and card art (plan §6). */
  accent: string;
  /** Darker ground used behind art. */
  ground: string;
  headline: string;
  overview: string[];
  /** Key into src/art/motifs.ts */
  motif: string;
  provisional: boolean;
}

export interface Experience {
  name: string;
  line: string;
  /** e.g. "Day 01 · 19:30" */
  when: string;
}

export interface TransitLeg {
  /** e.g. "Day 0 · 21:30" */
  depart: string;
  from: string;
  arrive: string;
  to: string;
  mode: string;
}

export type ItineraryRowKind = "experience" | "logistics" | "meal" | "free";

export interface ItineraryRow {
  time: string;
  title: string;
  line?: string;
  kind: ItineraryRowKind;
  duration?: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  rows: ItineraryRow[];
}

export interface Stay {
  /** Public: kind of stay. */
  type: string;
  /** Unlocked: property name. */
  name: string;
  room: string;
  checkIn: string;
  checkOut: string;
  nights: number;
}

export type OriginStatus = "open" | "confirmed" | "full" | "closed";

export interface DepartureOrigin {
  city: OriginCity;
  pricePerPerson: number;
  singleSupplement: number;
  seatsTotal: number;
  seatsAvailable: number;
  minSeats: number;
  status: OriginStatus;
  pickup: string;
}

export interface Departure {
  id: string;
  /** ISO dates, inclusive. */
  start: string;
  end: string;
  origins: DepartureOrigin[];
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface Trip {
  slug: string;
  type: TripType;
  destination: string; // Destination.slug
  name: string;
  subline: string;
  days: number;
  nights: number;
  pace: "Easy" | "Moderate" | "Active";
  groupSize: string;
  bestFor: string;
  why: string[];
  curatorNote: string;
  experiences: Experience[];
  /**
   * Transit legs per origin. Vacations may set `null` — guests make their
   * own way and the itinerary starts at check-in (plan §4, "Vacation transport").
   */
  transit: Partial<Record<OriginCity, TransitLeg[]>> | null;
  assembly: string;
  itinerary: ItineraryDay[];
  stay: Stay;
  food: { summary: string; detail: string[] };
  included: string[];
  excluded: string[];
  departures: Departure[];
  faqs: FaqItem[];
  seo: { title: string; description: string };
  provisional: boolean;
}

export interface Story {
  slug: string;
  title: string;
  dek: string;
  destination: string;
  relatedTrip?: string;
  readMinutes: number;
  published: string;
  author: string;
  body: Array<
    | { type: "p"; text: string }
    | { type: "h2"; text: string }
    | { type: "quote"; text: string }
  >;
  provisional: boolean;
}
