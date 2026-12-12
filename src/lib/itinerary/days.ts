/**
 * The shape of an itinerary's days, shared by the CRM editor, the API and the
 * guest's page. Everything that comes in from a client goes through
 * parseDays / parseList, which trim, cap and give each problem a plain message.
 */
import type { ItineraryRowKind, Trip } from "@/data/types";

export const ROW_KINDS = ["experience", "logistics", "meal", "free"] as const satisfies readonly ItineraryRowKind[];

export type PlanRow = {
  id: string;
  time: string; // "07:00" or "" for no set time
  title: string;
  line: string;
  kind: ItineraryRowKind;
};

export type PlanDay = {
  id: string;
  title: string;
  /** Where the guest sleeps that night; "" when it's the last day or not set. */
  stay: string;
  rows: PlanRow[];
};

export const ITINERARY_LIMITS = {
  title: 120,
  intro: 2000,
  days: 30,
  rowsPerDay: 20,
  dayTitle: 120,
  stay: 120,
  rowTitle: 120,
  rowLine: 400,
  listItems: 30,
  listItem: 200,
  priceNote: 300,
  name: 120,
  phone: 20,
  response: 2000,
  travellers: 60,
} as const;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Short random id for a day or row. Works in the browser and on the server. */
export function newId(): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 10);
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type Problem = { day: number; row?: number; message: string };

/** Validate the whole list of days. Rows with nothing in them are dropped, not refused. */
export function parseDays(input: unknown): { days: PlanDay[]; problems: Problem[] } {
  const problems: Problem[] = [];
  if (!Array.isArray(input)) return { days: [], problems: [{ day: 0, message: "days must be a list" }] };
  if (input.length > ITINERARY_LIMITS.days) {
    problems.push({ day: 0, message: `An itinerary can have up to ${ITINERARY_LIMITS.days} days` });
  }
  const seen = new Set<string>();
  const days = input.slice(0, ITINERARY_LIMITS.days).map((raw, di): PlanDay => {
    const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    let id = text(d.id, 24) || newId();
    if (seen.has(id)) id = newId();
    seen.add(id);
    const rowsIn = Array.isArray(d.rows) ? d.rows : [];
    if (rowsIn.length > ITINERARY_LIMITS.rowsPerDay) {
      problems.push({ day: di + 1, message: `A day can have up to ${ITINERARY_LIMITS.rowsPerDay} entries` });
    }
    const rows = rowsIn
      .slice(0, ITINERARY_LIMITS.rowsPerDay)
      .map((rr, ri): PlanRow | null => {
        const r = (rr && typeof rr === "object" ? rr : {}) as Record<string, unknown>;
        const time = text(r.time, 5);
        const title = text(r.title, ITINERARY_LIMITS.rowTitle);
        const line = text(r.line, ITINERARY_LIMITS.rowLine);
        if (!time && !title && !line) return null;
        if (time && !TIME.test(time)) problems.push({ day: di + 1, row: ri + 1, message: "Use a 24-hour time like 07:30" });
        const kind = (ROW_KINDS as readonly string[]).includes(r.kind as string) ? (r.kind as ItineraryRowKind) : "experience";
        let rid = text(r.id, 24) || newId();
        if (seen.has(rid)) rid = newId();
        seen.add(rid);
        return { id: rid, time, title, line, kind };
      })
      .filter((r): r is PlanRow => r !== null);
    return { id, title: text(d.title, ITINERARY_LIMITS.dayTitle), stay: text(d.stay, ITINERARY_LIMITS.stay), rows };
  });
  return { days, problems };
}

/** A list of short lines (what's included / not included). Blank lines are dropped. */
export function parseList(input: unknown): string[] | null {
  if (!Array.isArray(input)) return null;
  return input
    .map((v) => text(v, ITINERARY_LIMITS.listItem))
    .filter(Boolean)
    .slice(0, ITINERARY_LIMITS.listItems);
}

export const isIsoDate = (v: unknown): v is string => typeof v === "string" && DATE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isEmail = (v: string) => EMAIL.test(v) && v.length <= 254;

/** Start a plan from one of the site's trips: its days, rows and inclusions, ready to tailor. */
export function daysFromTrip(trip: Trip): { days: PlanDay[]; included: string[]; excluded: string[] } {
  const lastDay = trip.itinerary.length;
  return {
    days: trip.itinerary.map((d) => ({
      id: newId(),
      title: d.title,
      stay: d.day < lastDay ? trip.stay.type : "",
      rows: d.rows.map((r) => ({ id: newId(), time: TIME.test(r.time) ? r.time : "", title: r.title, line: r.line ?? "", kind: r.kind })),
    })),
    included: trip.included.slice(0, ITINERARY_LIMITS.listItems),
    excluded: trip.excluded.slice(0, ITINERARY_LIMITS.listItems),
  };
}

export const blankDay = (n: number): PlanDay => ({ id: newId(), title: `Day ${n}`, stay: "", rows: [] });

export type ReadinessIssue = { field: string; message: string };

/** What has to be true before a plan goes to the guest. */
export function readiness(it: {
  title: string;
  customerName: string;
  customerEmail: string;
  days: PlanDay[];
}): ReadinessIssue[] {
  const issues: ReadinessIssue[] = [];
  if (!it.title.trim()) issues.push({ field: "title", message: "Give the itinerary a title" });
  if (!it.customerName.trim()) issues.push({ field: "customerName", message: "Add the guest's name" });
  if (!it.customerEmail.trim()) issues.push({ field: "customerEmail", message: "Add the guest's email" });
  else if (!isEmail(it.customerEmail)) issues.push({ field: "customerEmail", message: "The guest's email doesn't look right" });
  if (it.days.length === 0) issues.push({ field: "days", message: "Add at least one day" });
  it.days.forEach((d, i) => {
    if (!d.title.trim()) issues.push({ field: `day:${d.id}`, message: `Day ${i + 1} needs a title` });
  });
  return issues;
}
