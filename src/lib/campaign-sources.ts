/**
 * The fixed lists campaign links are made from, and the clean-up every UTM goes
 * through. One spelling per source, so "Instagram", "insta" and "ig" never end
 * up as three rows in a report. Safe to import in the browser.
 */
export const LINK_SOURCES = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "youtube", label: "YouTube" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "google", label: "Google" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "x", label: "X (Twitter)" },
  { value: "newsletter", label: "Newsletter" },
  { value: "sms", label: "SMS" },
  { value: "creator", label: "Creator" },
  { value: "partner", label: "Partner" },
  { value: "event", label: "Event" },
  { value: "poster", label: "Poster or flyer" },
] as const;

export const LINK_MEDIUMS = [
  { value: "social", label: "Free post, story or reel" },
  { value: "paid", label: "Paid ad" },
  { value: "bio", label: "Profile link" },
  { value: "message", label: "Message or group" },
  { value: "email", label: "Email" },
  { value: "referral", label: "Someone else's page" },
  { value: "qr", label: "Printed QR code" },
] as const;

export const DIRECT = "direct";

const ALIASES: Record<string, string> = {
  ig: "instagram",
  insta: "instagram",
  "instagram.com": "instagram",
  fb: "facebook",
  "facebook.com": "facebook",
  yt: "youtube",
  "youtube.com": "youtube",
  wa: "whatsapp",
  twitter: "x",
  "x.com": "x",
  li: "linkedin",
  "linkedin.com": "linkedin",
};

/** Lowercase, dashes for spaces, plain characters only, 60 at most. Empty becomes null. */
export function cleanTag(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const tag = value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{M}\p{N}._-]/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return tag || null;
}

export function cleanSource(value: unknown): string | null {
  const tag = cleanTag(value);
  return tag ? (ALIASES[tag] ?? tag) : null;
}

const SOURCE_LABELS = new Map<string, string>(LINK_SOURCES.map((s) => [s.value, s.label]));

export function sourceLabel(source: string): string {
  if (source === DIRECT) return "Direct or unknown";
  return SOURCE_LABELS.get(source) ?? source;
}

/**
 * A destination on this site, as "/path/?query#hash", or null when it isn't one.
 * Anything that could send a visitor elsewhere is refused.
 */
export function cleanDestination(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u001f]/.test(raw) || raw.length > 500) return null;
  const base = "https://site.invalid";
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return null;
  }
  if (url.origin !== base || url.pathname.startsWith("//")) return null;
  if (/^\/(admin|api|go|r|_next|account|booking|review|itinerary|unsubscribe)(\/|$)/i.test(url.pathname)) return null;
  for (const key of [...url.searchParams.keys()]) if (key.toLowerCase().startsWith("utm_")) url.searchParams.delete(key);
  const path = url.pathname.endsWith("/") || /\.[a-z0-9]+$/i.test(url.pathname) ? url.pathname : `${url.pathname}/`;
  return `${path}${url.search}${url.hash}`;
}

/** `path` with the link's UTMs added. `utm_id` carries the short code, so a visit can be matched to its link. */
export function withUtms(
  path: string,
  link: { code: string; source: string; medium: string; campaign: string; content?: string | null }
): string {
  const url = new URL(path, "https://site.invalid");
  url.searchParams.set("utm_source", link.source);
  url.searchParams.set("utm_medium", link.medium);
  url.searchParams.set("utm_campaign", link.campaign);
  if (link.content) url.searchParams.set("utm_content", link.content);
  url.searchParams.set("utm_id", link.code);
  return `${url.pathname}${url.search}${url.hash}`;
}
