/**
 * Group bookings paid in shares (Prem, 30 Dec 2026: "lead covers it").
 *
 * The lead books for everyone and chooses to split. Each traveller gets an equal
 * share (the lead's takes the rounding) and a private link. Anyone can pay their
 * share in any order; the first payment confirms the booking and its seats. After
 * 48 hours the lead is asked to pay whatever is still unpaid, and the booking stays.
 * The lead can pay the rest at any time.
 *
 * Money stays on the existing rails: every share paid is its own Payment row,
 * captured through the same capture path, so invoices, the CRM, finance and
 * refunds see ordinary payments. A booking with more than one payment is
 * refunded by the team, payer by payer, never automatically.
 *
 * Demo checkout only for now (no money moves); live payments come later.
 */
import crypto from "crypto";
import jwt from "jsonwebtoken";
import type { Prisma, PrismaClient } from "@prisma/client";
import { getJwtSecret } from "@/lib/auth";
import { capturePayment } from "@/lib/payment-capture";
import { DEMO_ORDER_PREFIX, DEMO_PAYMENT_PREFIX } from "@/lib/razorpay";

export const SPLIT_WINDOW_HOURS = 48;
const PAYABLE = ["PENDING", "PAYMENT_INITIATED", "CONFIRMED"] as const;

export type Share = { id: string; position: number; label: string; amount: number; dueAt: string; paidAt: string | null; paidByLead: boolean };

/** Equal shares in paise; the first (the lead's) takes what doesn't divide. */
export function splitPaise(totalPaise: number, people: number): number[] {
  const each = Math.floor(totalPaise / people);
  return [totalPaise - each * (people - 1), ...Array.from({ length: people - 1 }, () => each)];
}

export const signShareToken = (shareId: string) => jwt.sign({ typ: "share", sid: shareId }, getJwtSecret()).replaceAll(".", "~");

export function readShareToken(token: string): string | null {
  try {
    const p = jwt.verify(decodeURIComponent(token).replaceAll("~", "."), getJwtSecret()) as { typ?: string; sid?: string };
    return p.typ === "share" && typeof p.sid === "string" ? p.sid : null;
  } catch {
    return null;
  }
}

export const sharePath = (shareId: string) => `/pay/${signShareToken(shareId)}/`;

const isMissing = (e: unknown) => (e as { code?: string })?.code === "P2021";

/** Whether the shares table exists yet (docs/db/2026-12-30-add-payment-shares.sql). */
export async function splitReady(): Promise<boolean> {
  const { getPrisma } = await import("@/lib/prisma");
  const prisma = getPrisma();
  if (!prisma) return false;
  try {
    await prisma.paymentShare.findFirst({ select: { id: true } });
    return true;
  } catch {
    return false;
  }
}

const toShare = (r: { id: string; position: number; label: string; amount: Prisma.Decimal; dueAt: Date; paidAt: Date | null; paidByLead: boolean }): Share => ({
  id: r.id,
  position: r.position,
  label: r.label,
  amount: Number(r.amount),
  dueAt: r.dueAt.toISOString(),
  paidAt: r.paidAt?.toISOString() ?? null,
  paidByLead: r.paidByLead,
});

/** The booking's shares, in order; [] when it isn't split, null before the table exists. */
export async function sharesOf(prisma: PrismaClient | Prisma.TransactionClient, bookingId: string): Promise<Share[] | null> {
  try {
    const rows = await prisma.paymentShare.findMany({ where: { bookingId }, orderBy: { position: "asc" } });
    return rows.map(toShare);
  } catch (e) {
    if (isMissing(e)) return null;
    throw e;
  }
}

type SplittableBooking = { id: string; status: string; travellers: number; totalAmount: Prisma.Decimal; leadName: string; bookingNumber: string };

export class SplitRefused extends Error {
  constructor(message: string, readonly status = 409, readonly code = "SPLIT_REFUSED") {
    super(message);
  }
}

/** Splits an unpaid booking, one share per traveller. Calling it again returns the same shares. */
export async function startSplit(prisma: PrismaClient, booking: SplittableBooking, names: string[], now = new Date()): Promise<Share[]> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${booking.id} FOR UPDATE`;
    const existing = await tx.paymentShare.findMany({ where: { bookingId: booking.id }, orderBy: { position: "asc" } });
    if (existing.length) return existing.map(toShare);
    if (booking.status !== "PENDING" && booking.status !== "PAYMENT_INITIATED") throw new SplitRefused("Only a booking that isn't paid yet can be split.");
    if (booking.travellers < 2) throw new SplitRefused("A booking for one person can't be split.");
    const captured = await tx.payment.count({ where: { bookingId: booking.id, status: { in: ["CAPTURED", "PARTIAL_REFUND", "REFUNDED"] } } });
    if (captured > 0) throw new SplitRefused("This booking already has a payment, so it can't be split now.");

    const parts = splitPaise(Math.round(Number(booking.totalAmount) * 100), booking.travellers);
    const dueAt = new Date(now.getTime() + SPLIT_WINDOW_HOURS * 3_600_000);
    const created = [];
    for (let i = 0; i < parts.length; i++) {
      const label = (names[i] ?? "").trim().slice(0, 80) || (i === 0 ? booking.leadName : `Traveller ${i + 1}`);
      created.push(await tx.paymentShare.create({ data: { bookingId: booking.id, position: i + 1, label, amount: parts[i] / 100, dueAt } }));
    }
    return created.map(toShare);
  });
}

/** Takes the split away again, while nobody has paid. */
export async function cancelSplit(prisma: PrismaClient, bookingId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`;
    if (await tx.paymentShare.count({ where: { bookingId, paidAt: { not: null } } })) throw new SplitRefused("Someone has already paid their share, so the split stays.");
    await tx.paymentShare.deleteMany({ where: { bookingId } });
  });
}

export type PaidOutcome = { amount: number; firstConfirmation: boolean; paidShares: number };

/**
 * Pays the given unpaid shares with one demo payment, through the normal capture
 * path. byLead marks shares the lead paid for someone else. Shares already paid
 * are skipped, so a double tap pays once.
 */
export async function payShares(prisma: PrismaClient, bookingId: string, shareIds: string[] | "all-unpaid", byLead: boolean, now = new Date()): Promise<PaidOutcome> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`;
      const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, select: { status: true, bookingNumber: true } });
      if (!PAYABLE.includes(booking.status as (typeof PAYABLE)[number])) throw new SplitRefused(`This booking is ${booking.status.toLowerCase().replace("_", " ")}, so it can't be paid now.`);
      const unpaid = await tx.paymentShare.findMany({
        where: { bookingId, paidAt: null, ...(shareIds === "all-unpaid" ? {} : { id: { in: shareIds } }) },
        orderBy: { position: "asc" },
      });
      if (!unpaid.length) return { amount: 0, firstConfirmation: false, paidShares: 0 };

      const amount = unpaid.reduce((s, r) => s + Math.round(Number(r.amount) * 100), 0) / 100;
      const stamp = `${booking.bookingNumber.replace(/[^a-zA-Z0-9]/g, "")}_${crypto.randomBytes(5).toString("hex")}`;
      const payment = await tx.payment.create({
        data: {
          bookingId,
          amount,
          currency: "INR",
          status: "INITIATED",
          gatewayOrderId: `${DEMO_ORDER_PREFIX}${stamp}`,
          idempotencyKey: crypto.randomUUID(),
          eventLog: [{ event: "order.created", source: "split_share", timestamp: now.toISOString(), payload: { amount, shares: unpaid.map((s) => s.position), byLead } }],
        },
        select: { id: true },
      });
      const outcome = await capturePayment(tx, {
        paymentRowId: payment.id,
        gatewayPaymentId: `${DEMO_PAYMENT_PREFIX}${stamp}`,
        method: "demo",
        source: "client_verify",
        payload: { demo: true, note: "Demo checkout, no money moved", shares: unpaid.map((s) => s.position) },
      }, now);
      if (outcome.kind === "mismatch") throw new SplitRefused(outcome.reason);
      if (outcome.kind === "paid_without_seat") throw new SplitRefused("The seats on this booking were released, so it can't be paid. Ask the team.", 409, "SEATS_RELEASED");
      await tx.paymentShare.updateMany({ where: { id: { in: unpaid.map((s) => s.id) } }, data: { paidAt: now, paidByLead: byLead, paymentId: payment.id } });
      return { amount, firstConfirmation: !outcome.alreadyConfirmed, paidShares: unpaid.length };
    },
    { maxWait: 10_000, timeout: 25_000 }
  );
}

/** What's left to pay on a split booking, and whether the friends' window has closed. */
export function splitSummary(shares: Share[], now = new Date()) {
  const unpaid = shares.filter((s) => !s.paidAt);
  const left = unpaid.reduce((s, x) => s + Math.round(x.amount * 100), 0) / 100;
  const dueAt = shares[0]?.dueAt ?? null;
  return { left, unpaid: unpaid.length, windowClosed: dueAt ? Date.parse(dueAt) <= now.getTime() : false, dueAt };
}
