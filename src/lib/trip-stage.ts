/**
 * What a booked trip needs to say right now.
 *
 * One pure function turns a booking, its trip, its documents and the time into
 * a headline, a line under it, what to do, and the list of where things stand.
 * It only ever states what the data holds. Where the site doesn't know yet
 * (a host's name, a flight), it says nothing or who will send it.
 */
import { RESERVATION_HOURS } from "@/lib/payments-mode";
import { dateSpan, setOffAt } from "@/lib/leave";
import { visaDoneBy, visaRuleFor, type VisaStatus } from "@/lib/visas/rules";
import type { ItineraryRow, OriginCity, Trip, Departure } from "@/data/types";

export type TripStage = "closed" | "pay" | "act" | "set" | "eve" | "travel" | "done";
export type TripTone = "rose" | "honey" | "sage" | "sky" | "night" | "cream";
export type DocStatus = "NONE" | "SUBMITTED" | "CHECKED" | "REJECTED";

export interface TripDocs {
  url: string;
  travellers: number;
  fromGuest: number;
  sent: number;
  passport: boolean;
  visa: boolean;
  people?: { doc: DocStatus; visa: VisaStatus | null }[];
}

export interface StageBooking {
  status: "PENDING" | "PAYMENT_INITIATED" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "COMPLETED" | "REFUND_PENDING" | "REFUNDED";
  travellers: number;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  pendingRefundAmount: number;
  confirmedAt: string | null;
  createdAt: string;
  expiresAt: string | null;
  names: string[];
}

export interface Step {
  title: string;
  detail?: string;
  state: "done" | "now" | "next";
  /** Whose move it is. Nothing for a step that is done or simply comes with time. */
  who?: "you" | "us";
}

export interface TripView {
  stage: TripStage;
  tone: TripTone;
  eyebrow: string;
  title: string;
  lead: string;
  steps: Step[];
  /** The day of the trip it is now, from 1. Only while travelling. */
  day: number | null;
  /** Where we are in today's plan: the row under way, and the one after it. */
  now: number | null;
  next: number | null;
}

const DAY_MS = 86_400_000;
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const firstName = (full: string | undefined) => full?.trim().split(/\s+/)[0] ?? "";
const own = (name: string) => `${name}\u2019s`;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const between = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** "20 Jan", or "Thu 11 Feb" with the weekday. */
export function shortDay(iso: string, weekday = false): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const text = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).replace("Sept", "Sep");
  return weekday ? `${d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })} ${text}` : text;
}

/** "17:25" as people say it: "5:25 pm"; "12:00" is "noon". */
export function clock12(hhmm: string): string {
  const total = minutes(hhmm);
  if (!Number.isFinite(total)) return hhmm;
  if (total === 720) return "noon";
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** Hours ahead of UTC where the trip happens. India unless listed. */
const OFFSET: Record<string, number> = { dubai: 4, thailand: 7, vietnam: 7, malaysia: 8, singapore: 8 };
const isAbroad = (destination: string) => destination in OFFSET;
export const hoursAhead = (destination: string) => OFFSET[destination] ?? 5.5;

function localNow(now: Date, hours: number): { date: string; time: string } {
  const shifted = new Date(now.getTime() + hours * 3_600_000).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

/** "Day 1 · 12:30 · Haveli courtyard, inside the fort" as a time and a place. */
export function meetingPoint(assembly: string): { time: string; place: string; from: boolean } | null {
  const m = /^Day\s+1\s*·\s*(from\s+)?(\d{2}:\d{2})\s*·\s*(.+)$/.exec(assembly);
  return m ? { from: !!m[1], time: m[2], place: m[3] } : null;
}

/* ── Documents ─────────────────────────────────────────────── */

type Need = { name: string; index: number; what: string; again: boolean };

const visaWord = (country: string) => (country === "United Arab Emirates" ? "UAE" : country);

/** What the guest still has to send, one entry a traveller. */
function needsFrom(docs: TripDocs | null, names: string[], rule: ReturnType<typeof visaRuleFor>): Need[] {
  if (!docs?.people) return [];
  return docs.people.flatMap((p, index) => {
    const name = firstName(names[index]) || `Traveller ${index + 1}`;
    const paper = docs.passport ? "passport" : "ID";
    if (p.doc === "REJECTED") return [{ name, index, what: paper, again: true }];
    if (p.doc === "NONE") return [{ name, index, what: paper, again: false }];
    if (p.visa === "NOT_STARTED" || p.visa === "REJECTED") {
      const what = rule?.route === "TEAM" ? "visa photo" : "visa";
      return [{ name, index, what, again: p.visa === "REJECTED" }];
    }
    return [];
  });
}

function needTitle(needs: Need[], travellers: number): string {
  const back = needs.filter((n) => n.again);
  if (back.length === 1) return `${own(back[0].name)} ${back[0].what} needs sending again.`;
  if (back.length > 1) return `${back.length} documents need sending again.`;
  if (needs.length === 1) return travellers === 1 ? `Your ${needs[0].what} is the last thing we need.` : `${own(needs[0].name)} ${needs[0].what} is the last thing we need.`;
  const what = new Set(needs.map((n) => n.what)).size === 1 ? needs[0].what : null;
  if (!what) return `We need documents for ${needs.length} of you.`;
  const plural = `${what}s`;
  if (needs.length === 2 && travellers === 2) return `We need both ${plural}.`;
  return needs.length === travellers ? `We need all ${needs.length} ${plural}.` : `We need ${needs.length} more ${plural}.`;
}

function docSteps(docs: TripDocs | null, names: string[], rule: ReturnType<typeof visaRuleFor>, start: string): Step[] {
  if (!docs?.people) return [];
  const paper = docs.passport ? "passport" : "ID";
  const steps: Step[] = [];
  if (docs.people.length <= 4) {
    docs.people.forEach((p, i) => {
      const name = firstName(names[i]) || `Traveller ${i + 1}`;
      const title = `${own(name)} ${paper}`;
      if (p.doc === "CHECKED") steps.push({ title, detail: "Checked", state: "done" });
      else if (p.doc === "SUBMITTED") steps.push({ title, detail: "Sent. We\u2019re checking it", state: "now", who: "us" });
      else steps.push({ title, detail: p.doc === "REJECTED" ? "Needs sending again" : "One page, about 2 minutes", state: "now", who: "you" });
    });
  } else {
    const inHand = docs.people.filter((p) => p.doc === "CHECKED" || p.doc === "SUBMITTED").length;
    const all = inHand === docs.people.length;
    const checked = docs.people.every((p) => p.doc === "CHECKED");
    steps.push({
      title: docs.passport ? "Passports" : "IDs",
      detail: checked ? "All checked" : all ? "All sent. We\u2019re checking them" : `${inHand} of ${docs.people.length} sent`,
      state: checked ? "done" : "now",
      who: checked ? undefined : all ? "us" : "you",
    });
  }
  if (rule && rule.route !== "NONE") {
    const n = docs.people.length;
    const of = (...s: VisaStatus[]) => docs.people!.filter((p) => p.visa && s.includes(p.visa)).length;
    const title = `${visaWord(rule.country)} ${n === 1 ? "visa" : "visas"}`;
    const by = shortDay(visaDoneBy(rule, start));
    if (of("APPROVED") === n) steps.push({ title, detail: n === 1 ? "Approved" : n === 2 ? "Both approved" : `All ${n} approved`, state: "done" });
    else if (rule.route === "TEAM") {
      if (of("NOT_STARTED", "REJECTED") > 0) {
        const ready = docs.people.every((p) => p.doc === "SUBMITTED" || p.doc === "CHECKED");
        steps.push(
          ready
            ? { title, detail: `We need ${of("NOT_STARTED", "REJECTED") === 1 ? "a photo" : "photos"} to apply`, state: "now", who: "you" }
            : { title, detail: "We apply once we have everyone\u2019s passport and photo", state: "next", who: "us" }
        );
      } else steps.push({ title, detail: of("SUBMITTED") ? "We have what we need to apply" : "Applied. Usually a few working days", state: "now", who: "us" });
    } else {
      const left = of("NOT_STARTED", "REJECTED");
      steps.push(
        left
          ? { title, detail: `Apply on the official site, then add ${left === 1 ? "it" : "them"} here by ${by}`, state: "now", who: "you" }
          : { title, detail: "Sent. We\u2019re checking them", state: "now", who: "us" }
      );
    }
  }
  return steps;
}

/* ── The view ──────────────────────────────────────────────── */

export interface StageInput {
  booking: StageBooking;
  trip?: Trip;
  departure?: Departure;
  origin?: string;
  /** null when the booking needs none; undefined while still loading. */
  docs?: TripDocs | null;
  /** The trip's name when it isn't in the catalogue any more. */
  fallbackName?: string;
  now?: Date;
}

export function tripView({ booking, trip, departure, origin, docs = null, fallbackName, now = new Date() }: StageInput): TripView {
  const place = (trip?.name ?? fallbackName ?? "Your trip").split(":")[0].trim();
  const base = { steps: [] as Step[], day: null, now: null, next: null };
  const dates = departure ? dateSpan(departure.start, departure.end) : "";
  const people = booking.travellers === 1 ? "just you" : `${booking.travellers} of you`;

  if (["CANCELLED", "EXPIRED", "REFUND_PENDING", "REFUNDED"].includes(booking.status)) {
    const eyebrow = dates || "Closed booking";
    if (booking.status === "EXPIRED") {
      return { ...base, stage: "closed", tone: "cream", eyebrow, title: "These seats went back on sale.", lead: "The payment didn\u2019t finish in time, so the booking closed. You can book the trip again if dates are open." };
    }
    const lead =
      booking.pendingRefundAmount > 0
        ? `${inr(booking.pendingRefundAmount)} is on its way back to you. Banks usually take 5 to 7 working days.`
        : booking.refundedAmount > 0
          ? `We\u2019ve refunded ${inr(booking.refundedAmount)} to the way you paid.`
          : booking.paidAmount > 0
            ? "Nothing was due back under the cancellation policy. If that looks wrong, ask us."
            : "You hadn\u2019t paid anything, so there\u2019s nothing to refund.";
    return { ...base, stage: "closed", tone: "cream", eyebrow, title: `Your ${place} trip is cancelled.`, lead };
  }

  if (booking.status === "PENDING" || booking.status === "PAYMENT_INITIATED") {
    // A gateway hold has its own end; a reservation keeps its seats for RESERVATION_HOURS.
    const held = booking.expiresAt ? new Date(booking.expiresAt) : new Date(Date.parse(booking.createdAt) + RESERVATION_HOURS * 3_600_000);
    const heldLocal = localNow(held, 5.5);
    const until = held > now ? `${heldLocal.date === localNow(now, 5.5).date ? "" : `${shortDay(heldLocal.date)}, `}${clock12(heldLocal.time)}` : null;
    return {
      ...base,
      stage: "pay",
      tone: "rose",
      eyebrow: dates,
      title: `Your ${booking.travellers === 1 ? "seat is" : "seats are"} held. Pay to confirm ${booking.travellers === 1 ? "it" : "them"}.`,
      lead: `${inr(booking.totalAmount)} for ${booking.travellers === 1 ? "one" : booking.travellers}, taxes included.${until ? ` We\u2019re holding ${booking.travellers === 1 ? "it" : "them"} until ${until}.` : ""}`,
      steps: [
        { title: `${place}, ${people}`, detail: dates, state: "done" },
        { title: "Payment", detail: inr(booking.totalAmount), state: "now", who: "you" },
      ],
    };
  }

  if (!departure || !trip) {
    return { ...base, stage: booking.status === "COMPLETED" ? "done" : "set", tone: "sage", eyebrow: "Confirmed", title: `You\u2019re booked for ${place}.`, lead: "Ask us if you need anything for this trip." };
  }

  const abroad = isAbroad(trip.destination);
  const ownWay = trip.transit === null;
  const here = localNow(now, 5.5);
  const there = localNow(now, OFFSET[trip.destination] ?? 5.5);
  const balance = booking.refundedAmount === 0 ? Math.max(0, booking.totalAmount - booking.paidAmount) : 0;
  const rule = visaRuleFor(trip.destination, departure.start);
  const meet = meetingPoint(trip.assembly);
  const row = departure.origins.find((o) => o.city === origin) ?? null;
  // Our own transport only: the trips abroad don't settle who books the flight, so nothing is said about it.
  const leg = !abroad && !ownWay ? trip.transit?.[origin as OriginCity]?.[0] : undefined;
  const off = setOffAt(departure.start, leg?.depart);

  if (booking.status === "COMPLETED" || there.date > departure.end) {
    const ago = between(departure.end, there.date);
    return {
      ...base,
      stage: "done",
      tone: "honey",
      eyebrow: dates,
      title: `${place}, done.`,
      lead: `${ago === 1 ? "You got back yesterday." : ago > 1 && ago < 60 ? `You got back ${ago} days ago.` : "Thank you for travelling with us."} Your invoice and the plan stay here.`,
    };
  }

  /* On the road */
  const travelling = there.date >= departure.start;
  if (travelling) {
    const day = between(departure.start, there.date) + 1;
    const rows = trip.itinerary.find((d) => d.day === day)?.rows ?? [];
    const at = minutes(there.time);
    const started = rows.filter((r) => minutes(r.time) <= at).length;
    const next = started < rows.length ? started : null;
    const current = started > 0 ? started - 1 : null;
    const night = at < 6 * 60 || at >= 19 * 60;
    const upcoming: ItineraryRow | undefined = next === null ? undefined : rows[next];
    const until = upcoming ? minutes(upcoming.time) - at : 0;
    const wait = until < 60 ? `in ${until} ${until === 1 ? "minute" : "minutes"}` : `at ${clock12(upcoming?.time ?? "00:00")}`;
    return {
      ...base,
      stage: "travel",
      tone: night ? "night" : "sky",
      eyebrow: `Day ${day} of ${trip.days}`,
      title: upcoming ? `${upcoming.title} ${wait}.` : day >= trip.days ? "That\u2019s the last of the plan. Safe travels home." : "That\u2019s everything for today. Sleep well.",
      lead: upcoming?.line ?? (upcoming ? (current !== null ? `Now: ${rows[current].title}.` : `${trip.itinerary.find((d) => d.day === day)?.title ?? place}.`) : ""),
      day,
      now: current,
      next,
    };
  }

  /* Still to come */
  const steps: Step[] = [
    {
      title: booking.travellers === 1 ? "Booked for you" : `Booked for ${booking.travellers}`,
      detail: balance > 0 ? `${inr(booking.paidAmount)} paid` : `Paid in full on ${shortDay(localNow(new Date(booking.confirmedAt ?? booking.createdAt), 5.5).date)}`,
      state: "done",
    },
  ];
  if (balance > 0) steps.push({ title: `Balance of ${inr(balance)}`, detail: `Due by ${shortDay(addDays(departure.start, -21))}`, state: "now", who: "you" });
  steps.push(...docSteps(docs, booking.names, rule, departure.start));
  if (rule && rule.route === "NONE") {
    const from = addDays(departure.start, -rule.doneDaysBefore);
    const open = here.date >= from;
    steps.push({ title: `${rule.country} arrival card`, detail: open ? "Free, online. Fill it before you land" : `Free, online. You can fill it from ${shortDay(from)}`, state: open ? "now" : "next", who: "you" });
  }
  if (ownWay) {
    steps.push({ title: "Make your own way there", detail: meet ? `Check in ${meet.from ? "from" : "at"} ${clock12(meet.time)}, ${meet.place}` : undefined, state: "next", who: "you" });
  } else {
    steps.push({ title: "Pickup details", detail: "Sent closer to the date, with where and when to meet", state: "next", who: "us" });
    if (off && row && leg) steps.push({ title: `Set off from ${leg.from}`, detail: `${shortDay(off.date, true)}, ${clock12(off.time)}`, state: "next" });
    else if (meet && !abroad) steps.push({ title: "Meet the group", detail: `${shortDay(departure.start, true)}, ${clock12(meet.time)}, ${meet.place}`, state: "next" });
  }

  const leaves = off?.date ?? departure.start;
  const daysTo = between(here.date, leaves);
  const count = daysTo <= 0 ? "today" : daysTo === 1 ? "tomorrow" : `in ${daysTo} days`;
  const eyebrow = `${place} ${count}`;

  const needs = needsFrom(docs, booking.names, rule);
  if (needs.length > 0) {
    const by = rule && rule.route !== "NONE" ? visaDoneBy(rule, departure.start) : null;
    const lead = needs.some((n) => n.again)
      ? "We couldn\u2019t use what was sent. The page shows what to fix."
      : by && by > here.date
        ? `Visas should be ready by ${shortDay(by)}, so sooner is better. It takes about 2 minutes a person.`
        : daysTo <= 21
          ? "The trip is close, so please add it today."
          : "It takes about 2 minutes a person.";
    return { ...base, stage: "act", tone: "rose", eyebrow, title: needTitle(needs, booking.travellers), lead, steps };
  }

  if (daysTo <= 1) {
    const when = daysTo <= 0 ? "today" : "tomorrow";
    if (off && leg) {
      const gone = daysTo < 0 || (daysTo === 0 && here.time > off.time);
      return {
        ...base,
        stage: "eve",
        tone: "honey",
        eyebrow,
        title: gone ? `You\u2019re on your way to ${place}.` : `You leave ${when} at ${clock12(off.time)}.`,
        lead: gone && meet ? `You meet the group at ${clock12(meet.time)}, ${meet.place}.` : `From ${row?.pickup ?? leg.from}. ${leg.mode}.`,
        steps,
      };
    }
    return {
      ...base,
      stage: "eve",
      tone: "honey",
      eyebrow,
      title: `${place} starts ${when}.`,
      lead: meet && !abroad ? `${ownWay ? "Check in" : "Meet"} ${meet.from ? "from" : "at"} ${clock12(meet.time)}, ${meet.place}.` : "Keep your passport, visa and booking number handy.",
      steps,
    };
  }

  const withUs = steps.some((s) => s.who === "us" && s.state === "now");
  return {
    ...base,
    stage: "set",
    tone: "sage",
    eyebrow,
    title: withUs ? "We have all we need from you." : balance > 0 ? `You\u2019re going to ${place}.` : `You\u2019re all set for ${place}.`,
    lead: withUs ? "We\u2019ll email you as soon as anything changes." : balance > 0 ? `${inr(balance)} is due by ${shortDay(addDays(departure.start, -21))}.` : `${dates}. Nothing to do for now.`,
    steps,
  };
}
