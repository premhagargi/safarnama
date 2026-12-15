import type { Origin, OriginCity } from "./types";

/** Departure cities. Order = display order. */
export const ORIGINS: Origin[] = [
  {
    slug: "delhi",
    name: "Delhi",
    intro:
      "The gateway for the Himalaya and the Thar. Spiti, Jaisalmer and Varanasi departures all run from here, most of them overnight so you wake up on the route.",
    fallback: "delhi",
  },
  {
    slug: "mumbai",
    name: "Mumbai",
    intro:
      "Closest to Kutch and Udaipur. Departures leave from the airport or by overnight train, and you meet everyone else at Assembly.",
    fallback: "delhi",
  },
  {
    slug: "bengaluru",
    name: "Bengaluru",
    intro:
      "Where One X Destiny is based. Every destination has a Bengaluru departure; the long-haul ones fly up the night before and start the next morning.",
    fallback: "delhi",
  },
  {
    slug: "hyderabad",
    name: "Hyderabad",
    intro:
      "Hyderabad joins the western and northern departures with its own transit leg. Dates open here once a Delhi or Mumbai date is confirmed.",
    fallback: "bengaluru",
  },
  {
    slug: "kolkata",
    name: "Kolkata",
    intro:
      "The short way into the Northeast. Meghalaya departures run from here; Varanasi is an overnight train away. Get first word when a new date opens.",
    fallback: "delhi",
  },
];

export const DEFAULT_ORIGIN: OriginCity = "delhi";

export function getOrigin(slug: OriginCity): Origin {
  const o = ORIGINS.find((x) => x.slug === slug);
  if (!o) throw new Error(`Unknown origin ${slug}`);
  return o;
}

export function originName(slug: OriginCity): string {
  return getOrigin(slug).name;
}
