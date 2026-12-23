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

function siteUrl(): string {
  const set = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (set) return set.replace(/\/+$/, "");
  const host = (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL)?.trim();
  if (host) return `https://${host.replace(/\/+$/, "")}`;
  return "https://onexdestiny.vercel.app";
}

export const SITE = {
  name: "One X Destiny",
  shortName: "One X Destiny",
  /** Other ways people write the name. Structured data only, never page copy. */
  alternateNames: ["OneXDestiny", "ONE-X-DESTINY", "onexdestiny.com"],
  /**
   * The address search engines and shared links should use. NEXT_PUBLIC_SITE_URL wins when set.
   * Otherwise it is the project's production address on Vercel: the custom domain once one is
   * added there, and the vercel.app address until then (Prem chose the vercel.app address,
   * 24 Dec 2026). The last fallback, for local builds, is that same address.
   */
  url: siteUrl(),
  locale: "en_IN",
  tagline: "Places worth keeping.",
  description:
    "Small-group tours and private holidays in India and abroad, from Spiti and Varanasi to Dubai and Vietnam, on fixed dates.",
  /** Contact channels are not confirmed yet — keep null until they are. */
  contact: {
    /** The team's number (Prem, 23 Dec 2026). Calls only: not confirmed for WhatsApp. NEXT_PUBLIC_SUPPORT_PHONE takes its place when set. */
    phone: { display: "+91 93801 52451", e164: "+919380152451" },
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
  /** The office, used on the footer Meridian. */
  base: "Bagalkot",
  homeCoordinates: "16.1780° N 75.6573° E",
  /**
   * The office address (Prem, 23 Dec 2026). Shown on policy pages, emails,
   * structured data and invoices. The COMPANY_ADDRESS and
   * NEXT_PUBLIC_COMPANY_ADDRESS variables, when set, take its place.
   */
  office: {
    lines: ["Plot No. 34, Subashaya Building, 2nd Floor", "12th Cross, Vidyagiri", "Bagalkot 587102, Karnataka, India"],
    street: "Plot No. 34, Subashaya Building, 2nd Floor, 12th Cross, Vidyagiri",
    locality: "Bagalkot",
    region: "Karnataka",
    postalCode: "587102",
    country: "IN",
  },
};

/** Our reviews on Google, and the form to write one. Null until the Business Profile is verified. */
export const GOOGLE_REVIEWS = SITE.googlePlaceId
  ? {
      read: `https://search.google.com/local/reviews?placeid=${encodeURIComponent(SITE.googlePlaceId)}`,
      write: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(SITE.googlePlaceId)}`,
    }
  : null;

/**
 * Where pictures and preview cards load from: the deployment that serves this site. This can differ
 * from SITE.url while the chosen domain still shows another page, and a picture must load wherever
 * a link is shared, so it never points at a domain that doesn't serve the site yet.
 */
export const ASSET_ORIGIN = (() => {
  const host = (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL)?.trim();
  return host ? `https://${host.replace(/\/+$/, "")}` : SITE.url;
})();

/** A file under /public as a full address on ASSET_ORIGIN. */
export function assetUrl(path: string): string {
  return `${ASSET_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export function absoluteUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const withSlash = clean.endsWith("/") ? clean : `${clean}/`;
  return `${SITE.url}${withSlash === "//" ? "/" : withSlash}`;
}

/** The number to show and dial: the Vercel setting when there is one, otherwise the office number. */
export function supportPhone(): { display: string; e164: string } {
  const raw = process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim();
  const digits = raw?.replace(/\D/g, "") ?? "";
  return raw && digits.length >= 10 ? { display: raw, e164: `+${digits}` } : SITE.contact.phone;
}

/** The office address as one line, or the Vercel setting when there is one. */
export function officeAddress(): string {
  return officeLines().join(", ");
}

/** The office address in lines, for blocks with room for more than one. */
export function officeLines(): string[] {
  const set = process.env.NEXT_PUBLIC_COMPANY_ADDRESS?.trim();
  return set ? set.split("|").map((l) => l.trim()).filter(Boolean) : SITE.office.lines;
}
