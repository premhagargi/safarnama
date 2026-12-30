/**
 * Seat ledger: the only place that moves package inventory for an existing booking.
 *
 * Invariant (see booking-status.ts): a booking holds `travellers` seats out of
 * `package.seatsAvailable` exactly while its status is seat-holding, and those
 * seats are also counted in `seatsOnHold` while it awaits payment.
 *
 * Every function here changes the booking's status with a conditional update
 * (`updateMany ... where status = <what we read>`) and only touches inventory
 * when that update matched. Two concurrent callers (admin cancel + webhook,
 * client verify + webhook, webhook retries) can therefore never both move seats.
 * Call these inside a transaction together with the related payment/refund writes.
 */
import { RESERVATION_HOURS } from "@/lib/payments-mode";
import type { BookingStatus, Prisma } from "@prisma/client";
import { holdsSeats, isAwaitingPayment } from "./booking-status";

type Tx = Prisma.TransactionClient;

export class LedgerConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LedgerConflictError";
  }
}

type BookingRow = {
  id: string;
  status: BookingStatus;
  travellers: number;
  packageId: string;
};

async function readBooking(tx: Tx, bookingId: string): Promise<BookingRow> {
  const booking = await tx.booking.findUnique({
    where: { id: bookingId },
    select: { id: true, status: true, travellers: true, packageId: true },
  });
  if (!booking) throw new LedgerConflictError("Booking not found");
  return booking;
}

/** Move the booking from `from` to `to` only if nobody changed it meanwhile. */
async function transition(
  tx: Tx,
  booking: BookingRow,
  to: BookingStatus,
  data: Prisma.BookingUpdateManyMutationInput = {}
): Promise<boolean> {
  const res = await tx.booking.updateMany({
    where: { id: booking.id, status: booking.status },
    data: { ...data, status: to },
  });
  return res.count === 1;
}

export type ReleaseResult = {
  previousStatus: BookingStatus;
  status: BookingStatus;
  seatsReleased: number;
};

/**
 * End a booking (CANCELLED, EXPIRED or REFUNDED) and return its seats once.
 * Idempotent: a booking that no longer holds seats only has its status
 * updated (e.g. CANCELLED -> REFUNDED after a later refund), with no seat change.
 */
export async function releaseBooking(
  tx: Tx,
  bookingId: string,
  to: Extract<BookingStatus, "CANCELLED" | "EXPIRED" | "REFUNDED">,
  now: Date = new Date()
): Promise<ReleaseResult> {
  const booking = await readBooking(tx, bookingId);
  const stamp: Prisma.BookingUpdateManyMutationInput = { cancelledAt: now };

  if (!holdsSeats(booking.status)) {
    if (booking.status === to) {
      return { previousStatus: booking.status, status: to, seatsReleased: 0 };
    }
    // Only a refund may relabel an already-released booking.
    if (to === "REFUNDED" && (booking.status === "CANCELLED" || booking.status === "EXPIRED" || booking.status === "COMPLETED")) {
      if (!(await transition(tx, booking, to))) {
        throw new LedgerConflictError("Booking changed while it was being updated. Reload and try again.");
      }
      return { previousStatus: booking.status, status: to, seatsReleased: 0 };
    }
    return { previousStatus: booking.status, status: booking.status, seatsReleased: 0 };
  }

  if (!(await transition(tx, booking, to, stamp))) {
    throw new LedgerConflictError("Booking changed while it was being updated. Reload and try again.");
  }

  await tx.package.update({
    where: { id: booking.packageId },
    data: {
      seatsAvailable: { increment: booking.travellers },
      ...(isAwaitingPayment(booking.status) ? { seatsOnHold: { decrement: booking.travellers } } : {}),
    },
  });

  return { previousStatus: booking.status, status: to, seatsReleased: booking.travellers };
}

/**
 * Hold a booking in REFUND_PENDING while a full refund is with the bank, or
 * put it back to CONFIRMED when the refunds no longer cover the payment.
 * (A failed cancellation refund is handled by settlePaymentRefunds, which
 * cancels the booking instead.) Both states hold seats, so inventory never
 * moves here.
 * Other statuses are left alone. Returns the booking's status afterwards.
 */
export async function setRefundPending(tx: Tx, bookingId: string, pending: boolean): Promise<BookingStatus> {
  const booking = await readBooking(tx, bookingId);
  const from: BookingStatus = pending ? "CONFIRMED" : "REFUND_PENDING";
  const to: BookingStatus = pending ? "REFUND_PENDING" : "CONFIRMED";
  if (booking.status !== from) return booking.status;
  if (!(await transition(tx, booking, to))) {
    throw new LedgerConflictError("Booking changed while it was being updated. Reload and try again.");
  }
  return to;
}

export type ConfirmResult =
  | { confirmed: true; alreadyConfirmed: boolean }
  | { confirmed: false; reason: "seats_unavailable" | "not_confirmable"; status: BookingStatus };

/**
 * Mark a booking CONFIRMED after payment (client verify, webhook, or admin).
 * - Awaiting payment: moves its seats out of `seatsOnHold`.
 * - Already confirmed: no-op (safe for verify + webhook racing).
 * - Expired/cancelled while the customer was paying: re-takes the seats if
 *   they are still free; otherwise leaves the booking as is so an admin can
 *   refund the captured payment.
 */
export async function confirmBooking(tx: Tx, bookingId: string, now: Date = new Date()): Promise<ConfirmResult> {
  const booking = await readBooking(tx, bookingId);

  if (booking.status === "CONFIRMED") return { confirmed: true, alreadyConfirmed: true };

  if (isAwaitingPayment(booking.status)) {
    if (!(await transition(tx, booking, "CONFIRMED", { confirmedAt: now }))) {
      const fresh = await readBooking(tx, bookingId);
      if (fresh.status === "CONFIRMED") return { confirmed: true, alreadyConfirmed: true };
      throw new LedgerConflictError("Booking changed while it was being confirmed");
    }
    await tx.package.update({
      where: { id: booking.packageId },
      data: { seatsOnHold: { decrement: booking.travellers } },
    });
    return { confirmed: true, alreadyConfirmed: false };
  }

  if (booking.status === "EXPIRED" || booking.status === "CANCELLED") {
    // Take the seats back only if enough are still free (atomic check-and-decrement).
    const taken = await tx.package.updateMany({
      where: { id: booking.packageId, seatsAvailable: { gte: booking.travellers } },
      data: { seatsAvailable: { decrement: booking.travellers } },
    });
    if (taken.count === 0) {
      return { confirmed: false, reason: "seats_unavailable", status: booking.status };
    }
    if (!(await transition(tx, booking, "CONFIRMED", { confirmedAt: now, cancelledAt: null }))) {
      throw new LedgerConflictError("Booking changed while it was being confirmed");
    }
    return { confirmed: true, alreadyConfirmed: false };
  }

  return { confirmed: false, reason: "not_confirmable", status: booking.status };
}

/**
 * Some travellers drop out of a booking that keeps going (partial refund).
 * Returns their seats and lowers the traveller count. At least one traveller
 * must remain; use releaseBooking to end the whole booking.
 */
export async function releaseTravellers(tx: Tx, bookingId: string, count: number): Promise<number> {
  if (!Number.isInteger(count) || count <= 0) return 0;
  const booking = await readBooking(tx, bookingId);
  if (!holdsSeats(booking.status)) return 0;
  if (count >= booking.travellers) {
    throw new LedgerConflictError("At least one traveller must remain; cancel or fully refund the booking instead");
  }

  const res = await tx.booking.updateMany({
    where: { id: booking.id, status: booking.status, travellers: booking.travellers },
    data: { travellers: { decrement: count } },
  });
  if (res.count !== 1) throw new LedgerConflictError("Booking changed while seats were being released");

  await tx.package.update({
    where: { id: booking.packageId },
    data: {
      seatsAvailable: { increment: count },
      ...(isAwaitingPayment(booking.status) ? { seatsOnHold: { decrement: count } } : {}),
    },
  });
  return count;
}

/**
 * Expire bookings whose payment hold lapsed, returning their seats.
 * Called lazily from inventory reads, so no cron is needed for correctness.
 */
export async function expireLapsedHolds(
  client: { $transaction: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>; booking: Tx["booking"] },
  opts: { packageId?: string; now?: Date; limit?: number } = {}
): Promise<number> {
  const now = opts.now ?? new Date();
  const lapsed = await client.booking.findMany({
    where: {
      status: { in: ["PENDING", "PAYMENT_INITIATED"] },
      OR: [
        { expiresAt: { lt: now } },
        // Reserved without payment (demo checkout): the seats go back after RESERVATION_HOURS.
        // The CRM's sample bookings (OXD-BK-DEMO-…) are left alone.
        { expiresAt: null, createdAt: { lt: new Date(now.getTime() - RESERVATION_HOURS * 3_600_000) }, NOT: { bookingNumber: { startsWith: "OXD-BK-DEMO-" } } },
      ],
      ...(opts.packageId ? { packageId: opts.packageId } : {}),
      // A booking with a captured payment must never expire; the webhook will confirm it.
      payments: { none: { status: { in: ["CAPTURED", "AUTHORIZED"] } } },
    },
    select: { id: true },
    take: opts.limit ?? 200,
  });

  let expired = 0;
  for (const { id } of lapsed) {
    try {
      const res = await client.$transaction((tx) => releaseBooking(tx, id, "EXPIRED", now));
      if (res.seatsReleased > 0) expired += 1;
    } catch (e) {
      if (!(e instanceof LedgerConflictError)) throw e;
      // Someone confirmed/cancelled it concurrently: nothing to do.
    }
  }
  return expired;
}

let lastFullSweep = 0;
const FULL_SWEEP_EVERY_MS = 30_000;

/**
 * Inventory reads call this before showing or selling seats, so a lapsed hold
 * returns its seats without a cron. It never throws: a failed sweep must not
 * stop a guest from seeing a trip or booking one. Sweeps across all packages
 * run at most every 30 seconds per server instance.
 */
export async function releaseLapsedHolds(
  client: Parameters<typeof expireLapsedHolds>[0],
  opts: { packageId?: string } = {}
): Promise<void> {
  if (!opts.packageId) {
    const now = Date.now();
    if (now - lastFullSweep < FULL_SWEEP_EVERY_MS) return;
    lastFullSweep = now;
  }
  try {
    await expireLapsedHolds(client, { packageId: opts.packageId, limit: opts.packageId ? 500 : 200 });
  } catch (e) {
    console.error("[seat-ledger] releasing lapsed holds failed", e);
  }
}
