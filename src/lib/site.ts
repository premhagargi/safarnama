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
  /** Other ways people write the name. Structured data only, never page copy. */
  alternateNames: ["OneXDestiny", "ONE-X-DESTINY", "onexdestiny.com"],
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
    youtube: null as string | null,
    linkedin: null as string | null,
    facebook: null as string | null,
  },
  /** Google Business Profile. Every Google review link stays hidden until this is set. */
  googlePlaceId: process.env.NEXT_PUBLIC_GOOGLE_PLACE_ID?.trim() || null,
  /** Base city, used on the footer Meridian. */
  base: "Bengaluru",
  homeCoordinates: "12.9716° N 77.5946° E",
};

/** Our reviews on Google, and the form to write one. Null until the Business Profile is verified. */
export const GOOGLE_REVIEWS = SITE.googlePlaceId
  ? {
      read: `https://search.google.com/local/reviews?placeid=${encodeURIComponent(SITE.googlePlaceId)}`,
      write: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(SITE.googlePlaceId)}`,
    }
  : null;

export function absoluteUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const withSlash = clean.endsWith("/") ? clean : `${clean}/`;
  return `${SITE.url}${withSlash === "//" ? "/" : withSlash}`;
}
