import type { Origin, OriginCity } from "./types";

/** Karnataka departure cities (plan §1). Order = display order. */
export const ORIGINS: Origin[] = [
  {
    slug: "bengaluru",
    name: "Bengaluru",
    intro:
      "Most departures start here. Overnight transit leaves from central pickup points so you wake up at the destination.",
    fallback: "bengaluru",
  },
  {
    slug: "mysuru",
    name: "Mysuru",
    intro:
      "Mysuru joins departures heading south and west, where the road from here is shorter than the road from Bengaluru.",
    fallback: "bengaluru",
  },
  {
    slug: "hubballi",
    name: "Hubballi",
    intro:
      "Hubballi is closer to Hampi, Gokarna and Hyderabad than Bengaluru is. Departures from here open once a date is confirmed from Bengaluru.",
    fallback: "belagavi",
  },
  {
    slug: "belagavi",
    name: "Belagavi",
    intro:
      "Belagavi travellers join northern departures with their own transit leg and meet everyone else at Assembly.",
    fallback: "hubballi",
  },
  {
    slug: "mangaluru",
    name: "Mangaluru",
    intro:
      "Mangaluru departures are planned for coastal and Western Ghats trips. Get first word when one opens.",
    fallback: "bengaluru",
  },
];

export const DEFAULT_ORIGIN: OriginCity = "bengaluru";

export function getOrigin(slug: OriginCity): Origin {
  const o = ORIGINS.find((x) => x.slug === slug);
  if (!o) throw new Error(`Unknown origin ${slug}`);
  return o;
}

export function originName(slug: OriginCity): string {
  return getOrigin(slug).name;
}
