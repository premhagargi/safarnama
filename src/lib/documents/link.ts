/**
 * The passports page for one booking: /documents/OXD-BK-.../. The booking number
 * only says which booking; the page and its uploads open only for the account
 * that made it, signed in. Older emails carried a signed token instead; those
 * still work and are sent on to the plain address.
 */
import jwt from "jsonwebtoken";
import { getJwtSecret } from "@/lib/auth";
import { liveSiteUrl } from "@/lib/reviews/link";

/** End of the departure day in India. */
const closesAt = (start: string) => Math.floor(Date.parse(`${start}T23:59:59+05:30`) / 1000);

export function signDocsToken(bookingNumber: string, tripStart: string): string {
  return jwt.sign({ typ: "docs", bk: bookingNumber, exp: closesAt(tripStart) }, getJwtSecret()).replaceAll(".", "~");
}

export function readDocsToken(token: string): string | null {
  try {
    const p = jwt.verify(decodeURIComponent(token).replaceAll("~", "."), getJwtSecret()) as { typ?: string; bk?: string };
    return p.typ === "docs" && typeof p.bk === "string" ? p.bk : null;
  } catch {
    return null;
  }
}

const BOOKING_REF = /^OXD-BK-[A-Z0-9-]{4,40}$/;

/** The booking a /documents/… address points at: a booking number, or an older signed link. */
export function bookingRefOf(param: string): string | null {
  const ref = decodeURIComponent(param).trim().toUpperCase();
  return BOOKING_REF.test(ref) ? ref : readDocsToken(param);
}

export const isPlainRef = (param: string) => BOOKING_REF.test(decodeURIComponent(param).trim().toUpperCase());

export const docsPath = (bookingNumber: string) => `/documents/${encodeURIComponent(bookingNumber)}/`;

// tripStart is kept so callers stay the same; the page itself closes when the trip starts.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const docsUrl = (bookingNumber: string, _tripStart?: string) => `${liveSiteUrl()}${docsPath(bookingNumber)}`;
