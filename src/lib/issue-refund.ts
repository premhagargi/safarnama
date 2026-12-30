/**
 * Issuing a refund: reserve under a row lock, call the gateway, then recompute
 * state. Used by the CRM and by a guest cancelling their own booking.
 */
import type { Prisma, RefundReason } from "@prisma/client";
import { afterResponse } from "@/lib/whatsapp/outbox";
import { emailRefundIssued } from "@/lib/mail/journey";
import { pushRefund } from "@/lib/push/events";
import { ok, err, serverError } from "@/lib/api";
import { pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { createRazorpayRefund } from "@/lib/razorpay";
import {
  countedRefundPaise,
  fromPaise,
  generateRefundNumber,
  lockPayment,
  parseRupeeAmount,
  settlePaymentRefunds,
  failedCancellationRefund,
  toPaise,
  appendPaymentEvent,
  releaseStaleDemoReservations,
} from "@/lib/refund-ledger";
import { LedgerConflictError, releaseBooking, releaseTravellers } from "@/lib/seat-ledger";
import { parsePaidBack, type PaidBack } from "@/lib/offline-payment";

export const REFUND_REASONS: readonly RefundReason[] = [
  "GUEST_CANCELLATION",
  "EXPEDITION_RESCHEDULED",
  "FORCE_MAJEURE",
  "MEDICAL_EMERGENCY",
  "SEAT_ADJUSTMENT",
  "OPERATOR_GOODWILL",
  "DUPLICATE_PAYMENT",
  "OTHER",
];

type RefundInput = {
  bookingNumber?: string;
  paymentId?: string;
  amount?: number;
  speed: "normal" | "optimum";
  reason: RefundReason;
  customReason: string | null;
  policyApplied: string | null;
  deductionAmount: number;
  travellersDroppingOut: number;
  adminNotes: string | null;
  /** End the booking: refund `amount` and keep the rest of the payment as the cancellation fee. */
  cancelBooking: boolean;
  /** For a payment that came in outside the gateway: how the team paid the guest back. */
  paidBack: PaidBack | null;
};

function parseInput(body: Record<string, unknown>): RefundInput | string {
  const bookingNumber = typeof body.bookingNumber === "string" ? body.bookingNumber.trim() : undefined;
  const paymentId = typeof body.paymentId === "string" ? body.paymentId.trim() : undefined;
  if (!bookingNumber && !paymentId) return "Either bookingNumber or paymentId is required";

  let amount: number | undefined;
  if (body.amount !== undefined && body.amount !== null && body.amount !== "") {
    const parsed = parseRupeeAmount(body.amount);
    if (parsed === null) return "Refund amount must be a positive number with at most two decimals";
    amount = parsed;
  }

  const deduction = body.deductionAmount === undefined ? 0 : Number(body.deductionAmount);
  if (!Number.isFinite(deduction) || deduction < 0) return "Deduction must be zero or more";

  // `seatsToRestore` is the older name the CRM used for travellers dropping out of a partial refund.
  const rawDrop = body.travellersDroppingOut ?? (body.restoreSeats ? body.seatsToRestore : 0) ?? 0;
  const drop = Number(rawDrop);
  if (!Number.isInteger(drop) || drop < 0) return "Travellers dropping out must be a whole number";

  let paidBack: PaidBack | null = null;
  if (body.paidBack !== undefined && body.paidBack !== null) {
    const parsed = parsePaidBack(body.paidBack);
    if (typeof parsed === "string") return parsed;
    paidBack = parsed;
  }

  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  return {
    bookingNumber,
    paymentId,
    amount,
    speed: body.speed === "optimum" ? "optimum" : "normal",
    reason: pickEnum(typeof body.reason === "string" ? body.reason : null, REFUND_REASONS) ?? "OTHER",
    customReason: str(body.customReason, 500),
    policyApplied: str(body.policyApplied, 200),
    deductionAmount: deduction,
    travellersDroppingOut: drop,
    adminNotes: str(body.adminNotes, 2000),
    cancelBooking: body.cancelBooking === true,
    paidBack,
  };
}

class RefundRejected extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function issueRefund(
  prisma: import("@prisma/client").PrismaClient,
  adminId: string,
  body: Record<string, unknown>
) {
  const input = parseInput(body);
  if (typeof input === "string") return err(input, 400);

  try {
    // ── 1. Reserve under a payment row lock ─────────────────────────────
    const reservation = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: input.bookingNumber ? { bookingNumber: input.bookingNumber } : { payments: { some: { id: input.paymentId } } },
        select: { id: true, bookingNumber: true, travellers: true, status: true },
      });
      if (!booking) throw new RefundRejected("Booking not found", 404);
      // A finished booking can't take another refund, even when a fee kept on
      // cancellation leaves its payment part-refunded.
      if (!input.cancelBooking && booking.status === "REFUNDED") {
        throw new RefundRejected("This booking has already been refunded", 409);
      }
      if (!input.cancelBooking && booking.status === "REFUND_PENDING") {
        throw new RefundRejected("A refund for this booking is already with the bank", 409);
      }

      const payment = await tx.payment.findFirst({
        where: {
          bookingId: booking.id,
          ...(input.paymentId ? { id: input.paymentId } : {}),
          status: { in: ["CAPTURED", "PARTIAL_REFUND"] },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, amount: true, gatewayPaymentId: true },
      });
      if (!payment) throw new RefundRejected("No captured payment on this booking can be refunded", 400);
      // Money that came in outside the gateway goes back the same way: the team
      // pays the guest, then records it here.
      const offline = !payment.gatewayPaymentId;
      if (offline && !input.paidBack) {
        throw new RefundRejected(
          "This payment came in outside the gateway, so it can't be refunded online. Pay the guest back yourself, then record how you did it.",
          400
        );
      }

      await lockPayment(tx, payment.id);
      await releaseStaleDemoReservations(tx, { paymentId: payment.id });
      const remainingPaise = toPaise(payment.amount) - (await countedRefundPaise(tx, payment.id));
      if (remainingPaise <= 0) throw new RefundRejected("This payment has already been fully refunded", 409);

      const amountPaise = input.amount !== undefined ? toPaise(input.amount) : remainingPaise;
      if (amountPaise > remainingPaise) {
        throw new RefundRejected(
          `Refund of ₹${fromPaise(amountPaise).toLocaleString("en-IN")} is more than the ₹${fromPaise(remainingPaise).toLocaleString("en-IN")} left to refund`,
          400
        );
      }
      const isFull = amountPaise === remainingPaise;
      // The fee kept on a cancellation is whatever isn't refunded. Outside a
      // cancellation nothing is kept: a partial refund leaves the rest paid.
      let deductionPaise = 0;
      if (input.cancelBooking) {
        // A cancelled booking whose refund failed can have the refund sent again.
        const resend = booking.status === "CANCELLED" && (await failedCancellationRefund(tx, booking.id)) !== null;
        if (!resend && !["CONFIRMED", "REFUND_PENDING"].includes(booking.status)) {
          throw new RefundRejected(`A ${booking.status.toLowerCase().replace("_", " ")} booking can't be cancelled from here`, 409);
        }
        deductionPaise = remainingPaise - amountPaise;
        input.travellersDroppingOut = 0;
      }
      if (isFull && input.travellersDroppingOut > 0) {
        // A full refund ends the booking and returns all its seats; nothing extra to drop.
        input.travellersDroppingOut = 0;
      }
      if (input.travellersDroppingOut >= booking.travellers) {
        throw new RefundRejected("At least one traveller must stay on a partial refund. Refund the full amount to cancel.", 400);
      }

      const refund = await tx.refund.create({
        data: {
          refundNumber: generateRefundNumber(),
          paymentId: payment.id,
          bookingId: booking.id,
          amount: fromPaise(amountPaise),
          currency: "INR",
          status: offline ? "PROCESSED" : "PENDING",
          speed: offline ? "offline" : input.speed,
          ...(offline
            ? {
                speedProcessed: "offline",
                arn: input.paidBack!.reference,
                processedAt: new Date(),
                rawResponse: { paidBack: input.paidBack!.method, reference: input.paidBack!.reference },
              }
            : {}),
          reason: input.reason,
          customReason: input.customReason,
          policyApplied: input.policyApplied,
          deductionAmount: fromPaise(deductionPaise),
          seatsRestored: 0,
          initiatedBy: adminId,
          adminNotes: input.adminNotes,
        },
      });
      // Cancelling a booking paid in shares: end it now and give its seats back. Each other
      // payment is then refunded on its own, and the booking reads Refunded once all are settled.
      if (input.cancelBooking && (await tx.payment.count({ where: { bookingId: booking.id, status: { in: ["CAPTURED", "PARTIAL_REFUND"] } } })) > 1) {
        await releaseBooking(tx, booking.id, "CANCELLED");
      }
      if (offline) {
        // Already paid back: settle now, in the same transaction.
        const now = new Date();
        let seatsRestored = 0;
        if (input.travellersDroppingOut > 0) seatsRestored = await releaseTravellers(tx, booking.id, input.travellersDroppingOut);
        await settlePaymentRefunds(tx, payment.id, now);
        const finalRefund = seatsRestored
          ? await tx.refund.update({ where: { id: refund.id }, data: { seatsRestored: { increment: seatsRestored } } })
          : await tx.refund.findUniqueOrThrow({ where: { id: refund.id } });
        await appendPaymentEvent(tx, payment.id, {
          event: "refund.paid_offline",
          refundNumber: refund.refundNumber,
          amount: fromPaise(amountPaise),
          method: input.paidBack!.method,
          reference: input.paidBack!.reference,
          adminId,
          timestamp: now.toISOString(),
        });
        const doneBooking = await tx.booking.findUniqueOrThrow({
          where: { id: booking.id },
          select: { bookingNumber: true, status: true, travellers: true },
        });
        const donePayment = await tx.payment.findUniqueOrThrow({
          where: { id: payment.id },
          select: { id: true, status: true, gatewayPaymentId: true },
        });
        return { kind: "paidBack" as const, done: { refund: finalRefund, booking: doneBooking, payment: donePayment } };
      }

      return { kind: "gateway" as const, refund, booking, payment, amountPaise };
    });
    if (reservation.kind === "paidBack") {
      const doneId = reservation.done.refund.id;
      // A guest cancelling gets their own cancellation email from that route.
      if (adminId !== "GUEST") afterResponse("refund email", () => emailRefundIssued(prisma, doneId));
      return refundResponse(reservation.done);
    }

    // ── 2. Call the gateway outside the transaction ─────────────────────
    let gateway;
    try {
      gateway = await createRazorpayRefund({
        paymentId: reservation.payment.gatewayPaymentId!,
        amountRupees: fromPaise(reservation.amountPaise),
        speed: input.speed,
        receipt: reservation.refund.refundNumber,
        notes: {
          bookingNumber: reservation.booking.bookingNumber,
          refundNumber: reservation.refund.refundNumber,
          reason: input.reason,
          initiatedBy: adminId,
        },
      });
    } catch (gatewayError) {
      const message = gatewayError instanceof Error && gatewayError.message ? gatewayError.message : "unknown gateway error";
      await prisma.refund.update({
        where: { id: reservation.refund.id },
        data: { status: "FAILED", failureReason: message.slice(0, 500) },
      });
      return err(`The payment gateway refused the refund: ${message}. No money moved.`, 502);
    }

    // ── 3. Finalise and recompute state ─────────────────────────────────
    const now = new Date();
    const processed = gateway.status === "processed";
    const result = await prisma.$transaction(async (tx) => {
      await lockPayment(tx, reservation.payment.id);
      const refund = await tx.refund.update({
        where: { id: reservation.refund.id },
        data: {
          gatewayRefundId: gateway.id,
          status: gateway.status === "failed" ? "FAILED" : processed ? "PROCESSED" : "PENDING",
          speedProcessed: gateway.speed_processed ?? input.speed,
          arn: gateway.acquirer_data?.arn ?? null,
          rawResponse: gateway as unknown as Prisma.InputJsonObject,
          processedAt: processed ? now : null,
        },
      });

      let seatsRestored = 0;
      if (input.travellersDroppingOut > 0) {
        seatsRestored = await releaseTravellers(tx, reservation.booking.id, input.travellersDroppingOut);
      }
      // Settling credits any seats it releases to the refund itself.
      await settlePaymentRefunds(tx, reservation.payment.id, now);
      const finalRefund = seatsRestored
        ? await tx.refund.update({ where: { id: refund.id }, data: { seatsRestored: { increment: seatsRestored } } })
        : await tx.refund.findUniqueOrThrow({ where: { id: refund.id } });

      await appendPaymentEvent(tx, reservation.payment.id, {
        event: "refund.issued",
        refundNumber: refund.refundNumber,
        gatewayRefundId: gateway.id,
        amount: Number(refund.amount),
        speed: input.speed,
        adminId,
        timestamp: now.toISOString(),
      });

      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: reservation.booking.id },
        select: { bookingNumber: true, status: true, travellers: true },
      });
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: reservation.payment.id },
        select: { id: true, status: true, gatewayPaymentId: true },
      });
      return { refund: finalRefund, booking, payment };
    });

    const refundId = result.refund.id;
    if (adminId !== "GUEST") {
      afterResponse("refund email", () => emailRefundIssued(prisma, refundId));
      afterResponse("refund on the phone", () => pushRefund(prisma, refundId));
    }
    return refundResponse(result);
  } catch (e) {
    if (e instanceof RefundRejected) return err(e.message, e.status);
    if (e instanceof LedgerConflictError) return err(e.message, 409);
    console.error("[admin/refunds POST]", e);
    return serverError(publicErrorMessage(e, "Failed to issue refund"));
  }
}

function refundResponse(result: {
  refund: Prisma.RefundGetPayload<object>;
  payment: { id: string; status: string; gatewayPaymentId: string | null };
  booking: { bookingNumber: string; status: string; travellers: number };
}) {
    return ok({
      refund: {
        id: result.refund.id,
        refundNumber: result.refund.refundNumber,
        gatewayRefundId: result.refund.gatewayRefundId,
        amount: Number(result.refund.amount),
        currency: result.refund.currency,
        status: result.refund.status,
        speed: result.refund.speed,
        speedProcessed: result.refund.speedProcessed,
        arn: result.refund.arn,
        reason: result.refund.reason,
        seatsRestored: result.refund.seatsRestored,
        processedAt: result.refund.processedAt?.toISOString() ?? null,
      },
      payment: result.payment,
      booking: result.booking,
    });
}
