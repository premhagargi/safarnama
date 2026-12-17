/**
 * Site-wide configuration.
 *
 * ── LAUNCH SWITCHES ─────────────────────────────────────────────
 * `INDEXABLE`      true lets search engines in. Trip prices are still draft
 *                  (src/data/trips.ts), so JSON-LD offers stay off until a
 *                  trip is marked `provisional: false`.
 * `PREVIEW_NOTICE` shows a slim "preview build" strip on every page.
 * ────────────────────────────────────────────────────────────────
 */
export const INDEXABLE = true;
export const PREVIEW_NOTICE = false;

export const SITE = {
  name: "One X Destiny",
  shortName: "One X Destiny",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://onexdestiny.com",
  locale: "en_IN",
  tagline: "Places worth keeping.",
  description:
    "Small-group tours and stay-led vacations in India and abroad, from Spiti and Varanasi to Dubai and Vietnam. Fixed dates and a Host on the ground.",
  /** Contact channels are not confirmed yet — keep null until they are. */
  contact: {
    whatsapp: null as string | null,
    email: null as string | null,
  },
  social: {
    instagram: null as string | null,
  },
  /** Base city, used on the footer Meridian. */
  base: "Bengaluru",
  homeCoordinates: "12.9716° N 77.5946° E",
};

export function absoluteUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const withSlash = clean.endsWith("/") ? clean : `${clean}/`;
  return `${SITE.url}${withSlash === "//" ? "/" : withSlash}`;
}
