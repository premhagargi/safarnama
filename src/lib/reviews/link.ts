/**
 * The private review link: a signed token good for one booking for 90 days.
 * It opens that booking's review form and nothing else.
 */
import jwt from "jsonwebtoken";
import { getJwtSecret } from "@/lib/auth";
import { SITE } from "@/lib/site";

// A dot in the last part of a path makes Next treat it as a file name and drop the trailing slash.
export function signReviewToken(bookingNumber: string, expiresInSeconds = 90 * 86_400): string {
  return jwt.sign({ typ: "review", bk: bookingNumber }, getJwtSecret(), { expiresIn: expiresInSeconds }).replaceAll(".", "~");
}

export function readReviewToken(token: string): string | null {
  try {
    const p = jwt.verify(decodeURIComponent(token).replaceAll("~", "."), getJwtSecret()) as { typ?: string; bk?: string };
    return p.typ === "review" && typeof p.bk === "string" ? p.bk : null;
  } catch {
    return null;
  }
}

/**
 * The address that really serves this app. On Vercel that is the project's own
 * production domain: the *.vercel.app one until a custom domain is connected,
 * then the custom one. So an emailed link never points at a domain we aren't on.
 */
export function liveSiteUrl(): string {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host ? `https://${host}` : SITE.url;
}

export const reviewUrl = (bookingNumber: string) => `${liveSiteUrl()}/review/${signReviewToken(bookingNumber)}/`;
