import { DESTINATIONS } from "@/data/destinations";
import { allTrips, tripPath } from "@/data/queries";

export interface SearchSuggestion {
  id: string;
  kind: "destination" | "trip";
  label: string;
  destinationSlug?: string;
  queryText: string;
  href?: string;
}

/**
 * Computes compact real-time autocomplete suggestions once at least 2 characters are typed.
 */
export function getSearchSuggestions(rawQuery: string, limit = 5): SearchSuggestion[] {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  const trips = allTrips();
  const scored: { score: number; item: SearchSuggestion }[] = [];

  for (const d of DESTINATIONS) {
    const cityL = d.city.toLowerCase();
    const regionL = d.region.toLowerCase();
    const slugL = d.slug.toLowerCase();

    let score = 0;
    if (cityL.startsWith(q) || slugL.startsWith(q)) score = 100;
    else if (cityL.includes(q)) score = 80;
    else if (regionL.includes(q)) score = 65;

    if (score > 0) {
      scored.push({
        score,
        item: {
          id: `dest-${d.slug}`,
          kind: "destination",
          label: d.city,
          destinationSlug: d.slug,
          queryText: d.city,
        },
      });
    }
  }

  for (const t of trips) {
    const nameL = t.name.toLowerCase();
    const subL = t.subline.toLowerCase();

    let score = 0;
    if (nameL.startsWith(q)) score = 90;
    else if (nameL.includes(q)) score = 70;
    else if (subL.includes(q)) score = 50;

    if (score > 0) {
      scored.push({
        score,
        item: {
          id: `trip-${t.slug}`,
          kind: "trip",
          label: t.name,
          destinationSlug: t.destination,
          queryText: t.name,
          href: tripPath(t),
        },
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.item);
}
