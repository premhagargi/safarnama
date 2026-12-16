/**
 * One readable name for a departure, worked out from its package slug
 * (`trip--departure--city`), e.g. "Varanasi: River and Ritual · 18 Dec 2026 · from Delhi".
 *
 * The CRM shows this instead of the stored package name, because rows that
 * were opened by a guest's booking (rather than the seed) were named with a
 * raw ISO date and no city.
 */
import { allTrips } from "@/data/queries";
import { ORIGINS } from "@/data/origins";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

let cache: Map<string, string> | null = null;

function labels(): Map<string, string> {
  if (cache) return cache;
  const map = new Map<string, string>();
  for (const t of allTrips()) {
    for (const dep of t.departures) {
      for (const o of dep.origins) {
        const city = ORIGINS.find((x) => x.slug === o.city)?.name ?? o.city;
        const from = t.transit === null ? "" : ` · from ${city}`;
        map.set(`${t.slug}--${dep.id}--${o.city}`, `${t.name} · ${shortDate(dep.start)}${from}`);
      }
    }
  }
  cache = map;
  return map;
}

/** The readable name for a package slug, or null when the slug isn't a known departure. */
export function departureLabel(slug: string | null | undefined): string | null {
  if (!slug) return null;
  return labels().get(slug) ?? null;
}

/** The name to show for a package row: the readable departure name, else what's stored. */
export function packageLabel(pkg: { slug?: string | null; name?: string | null } | null | undefined): string {
  if (!pkg) return "—";
  return departureLabel(pkg.slug) ?? pkg.name ?? pkg.slug ?? "—";
}

/** First and last day (YYYY-MM-DD) of the departure behind a package slug, or null when unknown. */
export function departureDates(slug: string | null | undefined): { start: string; end: string } | null {
  if (!slug) return null;
  const [tripSlug, depId] = slug.split("--");
  const dep = allTrips()
    .find((t) => t.slug === tripSlug)
    ?.departures.find((d) => d.id === depId);
  return dep ? { start: dep.start, end: dep.end } : null;
}
