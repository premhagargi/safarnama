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
import { releaseBooking, setRefundPending } from "./seat-ledger";
import { DEMO_PAYMENT_PREFIX } from "./razorpay";

type Tx = Prisma.TransactionClient;

/** How long a demo refund may sit half-done before its reservation is released. */
const STALE_DEMO_RESERVATION_MS = 2 * 60_000;

/**
 * Demo refunds never leave the app, so one still PENDING with no gateway id a
 * couple of minutes after it started was cut short before it finished (a slow
 * database, a timeout) and nothing moved. Mark it FAILED so its money counts as
 * refundable again. Refunds of real gateway payments are never touched here:
 * the gateway may hold one we didn't record, and the sync route settles those.
 */
export async function releaseStaleDemoReservations(
  db: Pick<Tx, "refund">,
  where: Prisma.RefundWhereInput = {}
): Promise<number> {
  const { count } = await db.refund.updateMany({
    where: {
      ...where,
      status: "PENDING",
      gatewayRefundId: null,
      createdAt: { lt: new Date(Date.now() - STALE_DEMO_RESERVATION_MS) },
      payment: { gatewayPaymentId: { startsWith: DEMO_PAYMENT_PREFIX } },
    },
    data: { status: "FAILED", failureReason: "Didn't finish, so nothing was refunded. You can refund this money again." },
  });
  return count;
}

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
  /** Paid out and fees kept now cover the whole payment, so the booking has ended. */
  fullyPaidOut: boolean;
  bookingStatus: string | null;
  seatsReleased: number;
};

/**
 * Recompute payment status from its refunds and move the booking to match.
 * Only refunds the gateway has accepted (they have a gateway id), or that the
 * team paid back outside the gateway (PROCESSED, no gateway id), count here;
 * bare reservations do not.
 *
 * Seats come back only once the bank has paid the whole amount out
 * (PROCESSED). While a full refund is still pending at the bank the booking
 * sits in REFUND_PENDING and keeps its seats.
 *
 * If that refund fails, the cancellation still stands: the booking moves to
 * CANCELLED, its seats go back on sale (credited to the failed refund, which
 * marks it as the one still owed), and the guest's money shows as owed until
 * the team sends the refund again. See failedCancellationRefund.
 */
/** Whether another captured payment on the booking still has money not refunded or kept as a fee. */
async function otherPaymentsUnsettled(tx: Tx, bookingId: string, exceptPaymentId: string): Promise<boolean> {
  const others = await tx.payment.findMany({
    where: { bookingId, id: { not: exceptPaymentId }, status: { in: ["CAPTURED", "PARTIAL_REFUND"] } },
    select: { amount: true, refunds: { where: { status: { in: [...COUNTED_REFUND_STATUSES] } }, select: { amount: true, deductionAmount: true } } },
  });
  return others.some((p) => p.refunds.reduce((s, r) => s + toPaise(r.amount) + toPaise(r.deductionAmount), 0) < toPaise(p.amount));
}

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
      // Gateway refunds once the gateway has them; refunds the team paid back
      // themselves are PROCESSED with no gateway id.
      OR: [{ gatewayRefundId: { not: null } }, { status: "PROCESSED" }],
    },
    select: { id: true, amount: true, deductionAmount: true, status: true, processedAt: true, createdAt: true },
  });
  const refundedPaise = accepted.reduce((sum, r) => sum + toPaise(r.amount), 0);
  const paidPaise = toPaise(payment.amount);
  const fullyRefunded = refundedPaise > 0 && refundedPaise >= paidPaise;
  // A cancellation refund keeps the policy fee (deductionAmount) and returns
  // the rest; together they settle the whole payment and end the booking.
  const settles = (rows: typeof accepted) => rows.reduce((sum, r) => sum + toPaise(r.amount) + toPaise(r.deductionAmount), 0);
  const settledPaise = settles(accepted);
  const settledOutPaise = settles(accepted.filter((r) => r.status === "PROCESSED"));
  // A booking paid in more than one payment (a group's shares) ends only when every
  // payment is settled: one share refunded leaves the others' money, and the booking, as they are.
  const othersOpen = await otherPaymentsUnsettled(tx, payment.bookingId, payment.id);
  const bookingEnds = !othersOpen && settledPaise > 0 && settledPaise >= paidPaise;
  const fullyPaidOut = settledOutPaise > 0 && settledOutPaise >= paidPaise;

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
  if (fullyPaidOut && !othersOpen) {
    const res = await releaseBooking(tx, payment.bookingId, "REFUNDED", now);
    bookingStatus = res.status;
    seatsReleased = res.seatsReleased;
    if (seatsReleased > 0) {
      // Credit the seats to the refund that finished the payout.
      const last = accepted
        .filter((r) => r.status === "PROCESSED")
        .sort((a, b) => (b.processedAt ?? b.createdAt).getTime() - (a.processedAt ?? a.createdAt).getTime())[0];
      if (last) await tx.refund.update({ where: { id: last.id }, data: { seatsRestored: { increment: seatsReleased } } });
    }
  } else {
    const booking = await tx.booking.findUnique({ where: { id: payment.bookingId }, select: { status: true } });
    if (!bookingEnds && booking?.status === "REFUND_PENDING") {
      // The refund that was ending this booking failed. The guest asked to
      // cancel, so the trip stays cancelled and the money stays owed.
      const res = await releaseBooking(tx, payment.bookingId, "CANCELLED", now);
      bookingStatus = res.status;
      seatsReleased = res.seatsReleased;
      const failed = await tx.refund.findFirst({
        where: { paymentId, status: "FAILED" },
        orderBy: { updatedAt: "desc" },
        select: { id: true, refundNumber: true },
      });
      if (failed && seatsReleased > 0) {
        await tx.refund.update({ where: { id: failed.id }, data: { seatsRestored: { increment: seatsReleased } } });
      }
      await appendPaymentEvent(tx, payment.id, {
        event: "refund.failed.booking_cancelled",
        refundNumber: failed?.refundNumber ?? null,
        seatsReleased,
        timestamp: now.toISOString(),
      });
    } else {
      bookingStatus = await setRefundPending(tx, payment.bookingId, bookingEnds);
    }
  }

  return { paymentStatus, refundedPaise, fullyRefunded, fullyPaidOut, bookingStatus, seatsReleased };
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

/**
 * Money the guest has paid on a booking that no refund or kept cancellation
 * fee accounts for yet, in paise. Cancelling a booking while this is above
 * zero would keep a guest's money without a decision, so the CRM routes it
 * through a refund instead.
 */
export async function unsettledPaidPaise(tx: Tx, bookingId: string): Promise<number> {
  const payments = await tx.payment.findMany({
    where: { bookingId, status: { in: ["CAPTURED", "PARTIAL_REFUND"] } },
    select: { amount: true, refunds: { where: { status: { in: [...COUNTED_REFUND_STATUSES] } }, select: { amount: true, deductionAmount: true } } },
  });
  return payments.reduce((sum, p) => {
    const settled = p.refunds.reduce((s, r) => s + toPaise(r.amount) + toPaise(r.deductionAmount), 0);
    return sum + Math.max(0, toPaise(p.amount) - settled);
  }, 0);
}

export type OwedRefund = {
  /** Money paid in that no refund or kept fee covers yet, in paise. */
  owedPaise: number;
  refund: {
    id: string;
    refundNumber: string;
    amount: number;
    deductionAmount: number;
    speed: string;
    reason: string;
    customReason: string | null;
    policyApplied: string | null;
    failureReason: string | null;
    failedAt: Date;
  };
};

/**
 * A cancelled booking whose cancellation refund failed at the bank, so the
 * guest is still owed money. The failed refund is the one that returned the
 * booking's seats (seatsRestored > 0). Null once a new refund covers the money,
 * and for bookings cancelled on purpose without a refund.
 */
export async function failedCancellationRefund(tx: Tx, bookingId: string): Promise<OwedRefund | null> {
  const booking = await tx.booking.findUnique({ where: { id: bookingId }, select: { status: true } });
  if (booking?.status !== "CANCELLED") return null;
  const marker = await tx.refund.findFirst({
    where: { bookingId, status: "FAILED", seatsRestored: { gt: 0 } },
    select: { id: true },
  });
  if (!marker) return null;
  // Show the latest failure: a resend can fail too.
  const failed = await tx.refund.findFirstOrThrow({
    where: { bookingId, status: "FAILED" },
    orderBy: { updatedAt: "desc" },
  });
  const owedPaise = await unsettledPaidPaise(tx, bookingId);
  if (owedPaise <= 0) return null;
  return {
    owedPaise,
    refund: {
      id: failed.id,
      refundNumber: failed.refundNumber,
      amount: Number(failed.amount),
      deductionAmount: Number(failed.deductionAmount),
      speed: failed.speed,
      reason: failed.reason,
      customReason: failed.customReason,
      policyApplied: failed.policyApplied,
      failureReason: failed.failureReason,
      failedAt: failed.updatedAt,
    },
  };
}
