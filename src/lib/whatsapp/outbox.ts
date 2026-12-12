/**
 * WhatsApp outbox: every message is a WhatsAppMessage row first, sent second.
 *
 * - Idempotent: each trigger has a dedupeKey. A second webhook, a retried
 *   request or a double click finds the existing row and never messages the
 *   guest twice.
 * - Consent first: we only message numbers that opted in (the box at
 *   checkout) and haven't replied STOP since.
 * - Never in the way: callers run these after the response, and a failure
 *   here is logged, never thrown into a booking or a payment.
 */
import { after } from "next/server";
import { Prisma, type PrismaClient, type WhatsAppKind, type WhatsAppMessage } from "@prisma/client";
import { ticketTrackerPath } from "@/lib/ticket-access";
import { canReach, siteUrl, toE164, whatsappMode } from "./config";
import { sendTemplate } from "./client";
import {
  HELLO_WORLD,
  TEMPLATES,
  cleanParam,
  departureFromSlug,
  firstName,
  istClock,
  seatsLabel,
} from "./templates";

type Db = PrismaClient;

/** Run after the response is sent; in tests or scripts, just run it. Never throws. */
export function afterResponse(label: string, fn: () => Promise<unknown>): void {
  const run = () =>
    fn().catch((e) => {
      console.error(`[whatsapp] ${label} failed`, e);
    });
  try {
    after(run);
  } catch {
    void run();
  }
}

// ── Consent ────────────────────────────────────────────────────────────────

export async function recordOptIn(db: Db, rawPhone: string, source: string): Promise<void> {
  const phone = toE164(rawPhone);
  if (!phone) return;
  const now = new Date();
  await db.whatsAppContact.upsert({
    where: { phone },
    create: { phone, optedInAt: now, source },
    update: { optedInAt: now, source },
  });
}

export async function recordOptOut(db: Db, rawPhone: string): Promise<void> {
  const phone = toE164(rawPhone);
  if (!phone) return;
  const now = new Date();
  await db.whatsAppContact.upsert({
    where: { phone },
    create: { phone, optedOutAt: now, source: "stop" },
    update: { optedOutAt: now },
  });
}

export type Consent = "opted_in" | "opted_out" | "none";

export function consentOf(c: { optedInAt: Date | null; optedOutAt: Date | null } | null): Consent {
  if (!c?.optedInAt) return c?.optedOutAt ? "opted_out" : "none";
  if (c.optedOutAt && c.optedOutAt >= c.optedInAt) return "opted_out";
  return "opted_in";
}

export async function consentFor(db: Db, phone: string): Promise<Consent> {
  return consentOf(await db.whatsAppContact.findUnique({ where: { phone } }));
}

// ── Queue and deliver ──────────────────────────────────────────────────────

type Draft = {
  dedupeKey: string;
  kind: WhatsAppKind;
  toPhone: string;
  template: string;
  language?: string;
  params: string[];
  bookingId?: string | null;
  ticketId?: string | null;
};

/** The row for this trigger: new, or the one an earlier call already made. */
export async function enqueue(db: Db, d: Draft): Promise<{ row: WhatsAppMessage; created: boolean }> {
  try {
    const row = await db.whatsAppMessage.create({
      data: {
        dedupeKey: d.dedupeKey,
        kind: d.kind,
        toPhone: d.toPhone,
        template: d.template,
        language: d.language ?? "en",
        params: d.params,
        bookingId: d.bookingId ?? null,
        ticketId: d.ticketId ?? null,
      },
    });
    return { row, created: true };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const row = await db.whatsAppMessage.findUnique({ where: { dedupeKey: d.dedupeKey } });
      if (row) return { row, created: false };
    }
    throw e;
  }
}

const skip = (db: Db, id: string, reason: string) =>
  db.whatsAppMessage.update({ where: { id }, data: { status: "SKIPPED", reason } });

/**
 * Send one queued row. Claims it first (attempts compare-and-set), so a
 * second caller racing on the same row sends nothing.
 */
export async function deliver(db: Db, id: string): Promise<WhatsAppMessage | null> {
  const row = await db.whatsAppMessage.findUnique({ where: { id } });
  if (!row || row.status !== "QUEUED") return row;

  const mode = whatsappMode();
  if (mode === "sandbox") return skip(db, id, "WhatsApp isn't connected yet, so nothing was sent.");
  if (row.kind !== "TEST" && (await consentFor(db, row.toPhone)) !== "opted_in") {
    return skip(db, id, "The guest hasn't agreed to WhatsApp messages, or replied STOP.");
  }
  if (!canReach(row.toPhone, mode)) {
    return skip(db, id, "Test mode: this number isn't on the WhatsApp test list, so nothing was sent.");
  }

  const claim = await db.whatsAppMessage.updateMany({
    where: { id, status: "QUEUED", attempts: row.attempts },
    data: { attempts: { increment: 1 } },
  });
  if (claim.count === 0) return db.whatsAppMessage.findUnique({ where: { id } });

  const res = await sendTemplate({
    to: row.toPhone,
    template: row.template,
    language: row.language,
    params: Array.isArray(row.params) ? (row.params as string[]) : [],
  });

  const now = new Date();
  return db.whatsAppMessage.update({
    where: { id },
    data: res.ok
      ? { status: "SENT", waMessageId: res.id, sentAt: now, reason: null, errorCode: null }
      : { status: "FAILED", reason: res.reason, errorCode: res.code, failedAt: now },
  });
}

async function queueAndSend(db: Db, d: Draft): Promise<WhatsAppMessage> {
  const { row, created } = await enqueue(db, d);
  if (!created) return row;
  return (await deliver(db, row.id)) ?? row;
}

// ── Triggers ───────────────────────────────────────────────────────────────

/** After a booking is confirmed (gateway, webhook or staff). Safe to call twice. */
export async function notifyBookingConfirmed(db: Db, bookingId: string): Promise<WhatsAppMessage | null> {
  const b = await db.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      bookingNumber: true,
      status: true,
      leadName: true,
      leadPhone: true,
      travellers: true,
      package: { select: { name: true, slug: true } },
    },
  });
  if (!b || b.status !== "CONFIRMED") return null;
  const phone = toE164(b.leadPhone);
  if (!phone || (await consentFor(db, phone)) !== "opted_in") return null;

  const t = TEMPLATES.BOOKING_CONFIRMED;
  return queueAndSend(db, {
    dedupeKey: `booking_confirmed:${b.id}`,
    kind: "BOOKING_CONFIRMED",
    toPhone: phone,
    template: t.name,
    params: [
      firstName(b.leadName),
      b.bookingNumber,
      cleanParam(b.package.name),
      departureFromSlug(b.package.slug),
      seatsLabel(b.travellers),
    ],
    bookingId: b.id,
  });
}

/** A seat hold with a few minutes left and no payment yet: one reminder per booking. */
export const REMINDER_WINDOW = { minLeftMs: 60_000, maxLeftMs: 7 * 60_000, minAgeMs: 3 * 60_000 };

export async function remindUnpaidHolds(db: Db, now = new Date(), limit = 50): Promise<number> {
  const due = await db.booking.findMany({
    where: {
      status: { in: ["PENDING", "PAYMENT_INITIATED"] },
      expiresAt: {
        gt: new Date(now.getTime() + REMINDER_WINDOW.minLeftMs),
        lt: new Date(now.getTime() + REMINDER_WINDOW.maxLeftMs),
      },
      createdAt: { lt: new Date(now.getTime() - REMINDER_WINDOW.minAgeMs) },
      payments: { none: { status: { in: ["CAPTURED", "AUTHORIZED"] } } },
    },
    select: {
      id: true,
      leadName: true,
      leadPhone: true,
      travellers: true,
      expiresAt: true,
      package: { select: { name: true, slug: true } },
    },
    orderBy: { expiresAt: "asc" },
    take: limit,
  });

  let sent = 0;
  for (const b of due) {
    const phone = toE164(b.leadPhone);
    if (!phone || !b.expiresAt || (await consentFor(db, phone)) !== "opted_in") continue;
    const t = TEMPLATES.PAYMENT_REMINDER;
    const tripPath = `/book/${encodeURIComponent(b.package.slug.split("--")[0])}/`;
    const row = await queueAndSend(db, {
      dedupeKey: `payment_reminder:${b.id}`,
      kind: "PAYMENT_REMINDER",
      toPhone: phone,
      template: t.name,
      params: [
        firstName(b.leadName),
        b.travellers === 1 ? "1 seat" : `${b.travellers} seats`,
        cleanParam(b.package.name),
        istClock(b.expiresAt),
        `${siteUrl()}${tripPath}`,
      ],
      bookingId: b.id,
    });
    if (row.status === "SENT") sent += 1;
  }
  return sent;
}

async function ticketContact(db: Db, ticketId: string) {
  const t = await db.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      ticketNumber: true,
      status: true,
      closedAt: true,
      customerName: true,
      customerPhone: true,
      booking: { select: { id: true, leadPhone: true } },
    },
  });
  if (!t) return null;
  const phone = toE164(t.customerPhone) ?? toE164(t.booking?.leadPhone);
  if (!phone || (await consentFor(db, phone)) !== "opted_in") return null;
  return { t, phone };
}

/** A staff reply the guest can see (not an internal note). */
export async function notifyTicketReply(db: Db, ticketId: string, messageId: string): Promise<WhatsAppMessage | null> {
  const c = await ticketContact(db, ticketId);
  if (!c) return null;
  const spec = TEMPLATES.TICKET_REPLY;
  return queueAndSend(db, {
    dedupeKey: `ticket_reply:${messageId}`,
    kind: "TICKET_REPLY",
    toPhone: c.phone,
    template: spec.name,
    params: [firstName(c.t.customerName), c.t.ticketNumber, `${siteUrl()}${ticketTrackerPath(c.t.ticketNumber)}`],
    bookingId: c.t.booking?.id ?? null,
    ticketId: c.t.id,
  });
}

/** Staff resolved or closed the ticket. Reopened and closed again sends again. */
export async function notifyTicketClosed(db: Db, ticketId: string): Promise<WhatsAppMessage | null> {
  const c = await ticketContact(db, ticketId);
  if (!c || !c.t.closedAt) return null;
  const spec = TEMPLATES.TICKET_CLOSED;
  return queueAndSend(db, {
    dedupeKey: `ticket_closed:${c.t.id}:${c.t.closedAt.toISOString()}`,
    kind: "TICKET_CLOSED",
    toPhone: c.phone,
    template: spec.name,
    params: [firstName(c.t.customerName), c.t.ticketNumber, `${siteUrl()}${ticketTrackerPath(c.t.ticketNumber)}`],
    bookingId: c.t.booking?.id ?? null,
    ticketId: c.t.id,
  });
}

/** Meta's hello_world to one of the test numbers, from Settings. */
export async function sendTestMessage(db: Db, phone: string, requestKey: string): Promise<WhatsAppMessage> {
  return queueAndSend(db, {
    dedupeKey: `test:${requestKey}`,
    kind: "TEST",
    toPhone: phone,
    template: HELLO_WORLD.name,
    language: HELLO_WORLD.language,
    params: [],
  });
}

/** Staff pressed "Try again" on a failed message. */
export async function retryMessage(db: Db, id: string): Promise<WhatsAppMessage | null> {
  const reset = await db.whatsAppMessage.updateMany({
    where: { id, status: "FAILED" },
    data: { status: "QUEUED", reason: null, errorCode: null, failedAt: null },
  });
  if (reset.count === 0) return db.whatsAppMessage.findUnique({ where: { id } });
  return deliver(db, id);
}

/**
 * Rows the after-response step never reached get sent now. Rows claimed but
 * never finished are marked failed instead of resent, because they may have
 * gone out and a guest should never get the same message twice.
 */
export async function sweepStuck(db: Db, now = new Date()): Promise<{ resent: number; unsure: number }> {
  const unclaimed = await db.whatsAppMessage.findMany({
    where: { status: "QUEUED", attempts: 0, createdAt: { lt: new Date(now.getTime() - 2 * 60_000) } },
    select: { id: true },
    take: 50,
  });
  let resent = 0;
  for (const { id } of unclaimed) {
    const r = await deliver(db, id);
    if (r?.status === "SENT") resent += 1;
  }
  const unsure = await db.whatsAppMessage.updateMany({
    where: { status: "QUEUED", attempts: { gt: 0 }, updatedAt: { lt: new Date(now.getTime() - 5 * 60_000) } },
    data: {
      status: "FAILED",
      failedAt: now,
      errorCode: "unconfirmed",
      reason: "We couldn't confirm whether this went out. Check with the guest before sending it again.",
    },
  });
  return { resent, unsure: unsure.count };
}
