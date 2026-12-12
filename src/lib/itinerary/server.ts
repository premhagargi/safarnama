/** Server-only helpers for itineraries: references, share tokens and the stored-row views. */
import crypto from "crypto";
import type { Itinerary } from "@prisma/client";
import { parseDays, readiness, type PlanDay, type ReadinessIssue } from "./days";
import type { ItineraryDetail, ItineraryListItem, PublicItinerary } from "./types";

/** Human reference, e.g. OXD-IT-2026-4K7Q2M. */
export function generateItineraryReference(now = new Date()): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let s = "";
  for (const b of crypto.randomBytes(6)) s += alphabet[b % alphabet.length];
  return `OXD-IT-${now.getFullYear()}-${s}`;
}

export const generateShareToken = () => crypto.randomBytes(18).toString("base64url");

/** Constant-time token check, so a guessed link can't be narrowed down by timing. */
export function tokenMatches(expected: string, given: string | null | undefined): boolean {
  if (!given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export type { PlanDay };

const iso = (d: Date | null) => (d ? d.toISOString() : null);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const planOf = (v: unknown): PlanDay[] => parseDays(v).days;

/** The guest's link. The token lives in the query so the page can be shared as one URL. */
export const itinerarySharePath = (reference: string, token: string) => `/itinerary/${encodeURIComponent(reference)}/?t=${encodeURIComponent(token)}`;

/** Today in India as YYYY-MM-DD, for "valid until" checks. */
export const todayIST = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export function toListItem(r: Itinerary): ItineraryListItem {
  return {
    id: r.id,
    reference: r.reference,
    title: r.title,
    status: r.status,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    startDate: r.startDate,
    travellers: r.travellers,
    days: planOf(r.days).length,
    priceTotal: r.priceTotal === null ? null : r.priceTotal / 100,
    sentAt: iso(r.sentAt),
    lastViewedAt: iso(r.lastViewedAt),
    respondedAt: iso(r.respondedAt),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export function toDetail(r: Itinerary): ItineraryDetail {
  const plan = planOf(r.days);
  const issues: ReadinessIssue[] = readiness({ title: r.title, customerName: r.customerName, customerEmail: r.customerEmail, days: plan });
  return {
    ...toListItem(r),
    version: r.version,
    customerPhone: r.customerPhone,
    userId: r.userId,
    inquiryId: r.inquiryId,
    basedOnTrip: r.basedOnTrip,
    intro: r.intro,
    plan,
    included: list(r.included),
    excluded: list(r.excluded),
    priceNote: r.priceNote,
    validUntil: r.validUntil,
    firstViewedAt: iso(r.firstViewedAt),
    viewCount: r.viewCount,
    response: r.response,
    archivedFrom: r.archivedFrom,
    createdAt: r.createdAt.toISOString(),
    sharePath: r.status === "DRAFT" || r.status === "ARCHIVED" ? null : itinerarySharePath(r.reference, r.shareToken),
    issues,
    unsentChanges: hasUnsentChanges(r),
  };
}

/** The parts of an itinerary the guest sees. Sending stores a copy of these. */
export type PublishedContent = Pick<
  PublicItinerary,
  "title" | "customerName" | "startDate" | "travellers" | "intro" | "plan" | "included" | "excluded" | "priceTotal" | "priceNote" | "validUntil"
>;

export function contentOf(r: Itinerary): PublishedContent {
  return {
    title: r.title,
    customerName: r.customerName,
    startDate: r.startDate,
    travellers: r.travellers,
    intro: r.intro,
    plan: planOf(r.days),
    included: list(r.included),
    excluded: list(r.excluded),
    priceTotal: r.priceTotal === null ? null : r.priceTotal / 100,
    priceNote: r.priceNote,
    validUntil: r.validUntil,
  };
}

/** The copy the guest's link shows; falls back to the live plan for rows sent before copies were kept. */
function publishedOf(r: Itinerary): PublishedContent {
  const p = r.published as Partial<PublishedContent> | null;
  if (!p || typeof p !== "object" || !Array.isArray(p.plan)) return contentOf(r);
  return { ...contentOf(r), ...p, plan: planOf(p.plan), included: list(p.included), excluded: list(p.excluded) };
}

/** Edits saved since the plan was last sent, which the guest can't see yet. */
export function hasUnsentChanges(r: Itinerary): boolean {
  if (!r.published || (r.status !== "SENT" && r.status !== "CHANGES_REQUESTED")) return false;
  return JSON.stringify(contentOf(r)) !== JSON.stringify(publishedOf(r));
}

export function toPublic(r: Itinerary, now = new Date()): PublicItinerary {
  const c = publishedOf(r);
  return {
    reference: r.reference,
    status: r.status,
    ...c,
    expired: Boolean(c.validUntil && c.validUntil < todayIST(now)) && r.status !== "ACCEPTED",
    respondedAt: iso(r.respondedAt),
    response: r.response,
  };
}
