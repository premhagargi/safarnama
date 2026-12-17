/** The private upload link for one booking. It stops working once the trip has started. */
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

export const docsUrl = (bookingNumber: string, tripStart: string) => `${liveSiteUrl()}/documents/${signDocsToken(bookingNumber, tripStart)}/`;
