/**
 * Refund ledger: keeps Payment and Booking state consistent with the Refund rows.
 *
 * Money rules:
 * - Amounts are compared in paise (integers), never as floating rupees.
 * - A refund counts against a payment while it is PENDING or PROCESSED. A
 *   PENDING row with no gateway id is a reservation made before calling the
 *   gateway, so two admins (or a double click) can never refund the same money.
 * - Payment/Booking status is always recomputed from the rows, so webhook
 *   retries and admin actions converge on the same answer.
 */
import crypto from "crypto";
import type { Prisma, PaymentStatus } from "@prisma/client";
import { releaseBooking } from "./seat-ledger";

type Tx = Prisma.TransactionClient;

export const COUNTED_REFUND_STATUSES = ["PENDING", "PROCESSED"] as const;

export function toPaise(rupees: number | Prisma.Decimal | string): number {
  return Math.round(Number(rupees) * 100);
}

export function fromPaise(paise: number): number {
  return paise / 100;
}

/** Accepts a positive rupee amount with at most two decimals. */
export function parseRupeeAmount(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return null;
  if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return null;
  return n;
}

/** Collision-resistant human reference, e.g. OXD-RF-2026-7Q2K9XMA. */
export function generateRefundNumber(now: Date = new Date()): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(8);
  let suffix = "";
  for (const b of bytes) suffix += alphabet[b % alphabet.length];
  return `OXD-RF-${now.getFullYear()}-${suffix}`;
}

/** Lock the payment row for the rest of the transaction (Postgres row lock). */
export async function lockPayment(tx: Tx, paymentId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${paymentId} FOR UPDATE`;
}

/** Sum of refunds that currently count against a payment, in paise. */
export async function countedRefundPaise(tx: Tx, paymentId: string): Promise<number> {
  const rows = await tx.refund.findMany({
    where: { paymentId, status: { in: [...COUNTED_REFUND_STATUSES] } },
    select: { amount: true },
  });
  return rows.reduce((sum, r) => sum + toPaise(r.amount), 0);
}

export type SettleResult = {
  paymentStatus: PaymentStatus;
  refundedPaise: number;
  fullyRefunded: boolean;
  bookingStatus: string | null;
  seatsReleased: number;
};

/**
 * Recompute payment status from its refunds and, on a full refund, end the
 * booking and return its seats (once). Only refunds the gateway has accepted
 * (they have a gateway id) count here; bare reservations do not.
 */
export async function settlePaymentRefunds(
  tx: Tx,
  paymentId: string,
  now: Date = new Date()
): Promise<SettleResult> {
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, amount: true, status: true, bookingId: true, refundedAt: true },
  });
  if (!payment) throw new Error("Payment not found");

  const accepted = await tx.refund.findMany({
    where: {
      paymentId,
      status: { in: [...COUNTED_REFUND_STATUSES] },
      gatewayRefundId: { not: null },
    },
    select: { amount: true },
  });
  const refundedPaise = accepted.reduce((sum, r) => sum + toPaise(r.amount), 0);
  const paidPaise = toPaise(payment.amount);
  const fullyRefunded = refundedPaise > 0 && refundedPaise >= paidPaise;

  // Only payments that were actually captured move between these states.
  const refundable: PaymentStatus[] = ["CAPTURED", "PARTIAL_REFUND", "REFUNDED"];
  let paymentStatus = payment.status;
  if (refundable.includes(payment.status)) {
    paymentStatus = fullyRefunded ? "REFUNDED" : refundedPaise > 0 ? "PARTIAL_REFUND" : "CAPTURED";
    if (paymentStatus !== payment.status) {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: paymentStatus,
          refundedAt: fullyRefunded ? payment.refundedAt ?? now : null,
        },
      });
    }
  }

  let bookingStatus: string | null = null;
  let seatsReleased = 0;
  if (fullyRefunded) {
    const res = await releaseBooking(tx, payment.bookingId, "REFUNDED", now);
    bookingStatus = res.status;
    seatsReleased = res.seatsReleased;
  }

  return { paymentStatus, refundedPaise, fullyRefunded, bookingStatus, seatsReleased };
}

/** Append one entry to a payment's JSON event log. */
export async function appendPaymentEvent(
  tx: Tx,
  paymentId: string,
  entry: Record<string, unknown>
): Promise<void> {
  const payment = await tx.payment.findUnique({ where: { id: paymentId }, select: { eventLog: true } });
  const log = Array.isArray(payment?.eventLog) ? (payment.eventLog as Prisma.JsonArray) : [];
  await tx.payment.update({
    where: { id: paymentId },
    data: { eventLog: [...log, entry as Prisma.JsonObject] },
  });
}
