import crypto from "crypto";
import { SITE } from "@/lib/site";

/** Unguessable, URL-safe token for one subscriber's unsubscribe link. */
export function newUnsubscribeToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function siteUrl(): string {
  return SITE.url.replace(/\/+$/, "");
}

export function unsubscribePageUrl(token: string, sendId?: string): string {
  return `${siteUrl()}/unsubscribe/${encodeURIComponent(token)}/${sendId ? `?s=${encodeURIComponent(sendId)}` : ""}`;
}

/** One-click endpoint for the List-Unsubscribe header (RFC 8058). */
export function oneClickUnsubscribeUrl(token: string, sendId?: string): string {
  const sp = new URLSearchParams({ token });
  if (sendId) sp.set("s", sendId);
  return `${siteUrl()}/api/newsletter/unsubscribe/?${sp.toString()}`;
}
