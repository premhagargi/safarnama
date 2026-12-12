/**
 * Validates an itinerary edit from the CRM. Returns the fields to write, or a
 * message for the first thing that's wrong.
 */
import type { Prisma } from "@prisma/client";
import { ITINERARY_LIMITS, isEmail, isIsoDate, parseDays, parseList } from "./days";

export type PatchResult = { data: Prisma.ItineraryUpdateManyMutationInput } | { error: string; code?: string };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : null);

export function parseItineraryPatch(body: Record<string, unknown>): PatchResult {
  const data: Prisma.ItineraryUpdateManyMutationInput = {};

  if (body.title !== undefined) {
    const t = str(body.title, ITINERARY_LIMITS.title);
    if (!t) return { error: "Give the itinerary a title" };
    data.title = t;
  }
  if (body.customerName !== undefined) {
    const v = str(body.customerName, ITINERARY_LIMITS.name);
    if (v === null) return { error: "Name must be text" };
    data.customerName = v;
  }
  if (body.customerEmail !== undefined) {
    const v = str(body.customerEmail, 254);
    if (v === null) return { error: "Email must be text" };
    // Kept while typing; the send step insists on a valid one.
    data.customerEmail = v.toLowerCase();
  }
  if (body.customerPhone !== undefined) {
    const v = str(body.customerPhone, ITINERARY_LIMITS.phone);
    if (v === null || !/^[+\d\s()-]*$/.test(v)) return { error: "Use digits for the phone, e.g. +91 98765 43210" };
    data.customerPhone = v;
  }
  if (body.startDate !== undefined) {
    if (body.startDate === null || body.startDate === "") data.startDate = null;
    else if (!isIsoDate(body.startDate)) return { error: "Start date must be a date" };
    else data.startDate = body.startDate;
  }
  if (body.validUntil !== undefined) {
    if (body.validUntil === null || body.validUntil === "") data.validUntil = null;
    else if (!isIsoDate(body.validUntil)) return { error: "Valid-until must be a date" };
    else data.validUntil = body.validUntil;
  }
  if (body.travellers !== undefined) {
    const n = Number(body.travellers);
    if (!Number.isInteger(n) || n < 1 || n > ITINERARY_LIMITS.travellers) return { error: `Travellers must be 1 to ${ITINERARY_LIMITS.travellers}` };
    data.travellers = n;
  }
  if (body.intro !== undefined) {
    const v = typeof body.intro === "string" ? body.intro.slice(0, ITINERARY_LIMITS.intro) : null;
    if (v === null) return { error: "Intro must be text" };
    data.intro = v;
  }
  if (body.priceTotal !== undefined) {
    if (body.priceTotal === null || body.priceTotal === "") data.priceTotal = null;
    else {
      const n = Number(body.priceTotal);
      if (!Number.isFinite(n) || n < 0 || n > 1e8 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) {
        return { error: "Price must be a rupee amount with at most two decimals" };
      }
      data.priceTotal = Math.round(n * 100);
    }
  }
  if (body.priceNote !== undefined) {
    const v = str(body.priceNote, ITINERARY_LIMITS.priceNote);
    if (v === null) return { error: "Price note must be text" };
    data.priceNote = v;
  }
  if (body.included !== undefined) {
    const v = parseList(body.included);
    if (!v) return { error: "Included must be a list" };
    data.included = v;
  }
  if (body.excluded !== undefined) {
    const v = parseList(body.excluded);
    if (!v) return { error: "Not included must be a list" };
    data.excluded = v;
  }
  if (body.plan !== undefined) {
    const { days, problems } = parseDays(body.plan);
    if (problems.length) {
      const p = problems[0];
      return { error: p.day ? `Day ${p.day}${p.row ? `, entry ${p.row}` : ""}: ${p.message}` : p.message, code: "INVALID_PLAN" };
    }
    data.days = days as unknown as Prisma.InputJsonValue;
  }
  return { data };
}

export { isEmail };
