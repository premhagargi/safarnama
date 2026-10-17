/**
 * Site-wide configuration.
 *
 * ── LAUNCH SWITCHES ─────────────────────────────────────────────
 * `INDEXABLE`      false while trips/prices are placeholders. Keeps the
 *                  preview build out of search results (robots.txt
 *                  disallows all, every page gets noindex). Flip to true
 *                  only when real package data is in src/data/trips.ts.
 * `PREVIEW_NOTICE` shows the slim "preview build" strip at the top of
 *                  every page. Turn off together with INDEXABLE.
 * ────────────────────────────────────────────────────────────────
 */
export const INDEXABLE = true;
export const PREVIEW_NOTICE = false;

export const SITE = {
  name: "ONE-X-DESTINY",
  shortName: "ONE-X",
  url: "https://onexdestiny.com", // TODO(launch): confirm production domain
  locale: "en_IN",
  tagline: "Places worth keeping.",
  description:
    "Premium Tours and Vacations from Bengaluru and Karnataka, on fixed dates with a Host on the ground. Every trip ends with a numbered Destination Card.",
  /** Contact channels are not confirmed yet — keep null until they are. */
  contact: {
    whatsapp: null as string | null,
    email: null as string | null,
  },
  social: {
    instagram: null as string | null,
  },
  /** Bengaluru — used on the footer Meridian. */
  homeCoordinates: "12.9716° N 77.5946° E",
};

export function absoluteUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const withSlash = clean.endsWith("/") ? clean : `${clean}/`;
  return `${SITE.url}${withSlash === "//" ? "/" : withSlash}`;
}
