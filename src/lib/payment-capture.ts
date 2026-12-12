/**
 * One code path for "the gateway says this order was paid", used by both the
 * client verify call and the Razorpay webhook. Whichever arrives first wins;
 * the other becomes a no-op. Seats move exactly once.
 */
import type { Prisma } from "@prisma/client";
import { confirmBooking } from "./seat-ledger";
import { lockPayment, appendPaymentEvent } from "./refund-ledger";

type Tx = Prisma.TransactionClient;

export type CaptureInput = {
  paymentRowId: string;
  gatewayPaymentId: string;
  method?: string | null;
  signature?: string | null;
  source: "client_verify" | "webhook";
  payload?: Record<string, unknown>;
};

export type CaptureOutcome =
  | { kind: "confirmed"; alreadyConfirmed: boolean }
  /** Money was taken but the seats were gone (hold expired and resold). Needs a refund. */
  | { kind: "paid_without_seat"; bookingStatus: string }
  | { kind: "mismatch"; reason: string };

export async function capturePayment(tx: Tx, input: CaptureInput, now = new Date()): Promise<CaptureOutcome> {
  await lockPayment(tx, input.paymentRowId);
  const payment = await tx.payment.findUniqueOrThrow({
    where: { id: input.paymentRowId },
    select: { id: true, status: true, bookingId: true, gatewayPaymentId: true },
  });

  if (payment.gatewayPaymentId && payment.gatewayPaymentId !== input.gatewayPaymentId) {
    return { kind: "mismatch", reason: "A different gateway payment is already recorded for this order" };
  }

  if (payment.status !== "CAPTURED" && payment.status !== "PARTIAL_REFUND" && payment.status !== "REFUNDED") {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "CAPTURED",
        gatewayPaymentId: input.gatewayPaymentId,
        ...(input.method ? { paymentMethod: input.method } : {}),
        ...(input.signature ? { gatewaySignature: input.signature } : {}),
        failureReason: null,
      },
    });
    await appendPaymentEvent(tx, payment.id, {
      event: "payment.captured",
      source: input.source,
      timestamp: now.toISOString(),
      payload: input.payload ?? { paymentId: input.gatewayPaymentId },
    });
  }

  const result = await confirmBooking(tx, payment.bookingId, now);
  if (result.confirmed) return { kind: "confirmed", alreadyConfirmed: result.alreadyConfirmed };

  // Paid but cannot be seated: record it loudly so the CRM shows it as needing a refund.
  await tx.payment.update({
    where: { id: payment.id },
    data: { failureReason: "Paid after the seat hold ended and no seats were left. Refund needed." },
  });
  await appendPaymentEvent(tx, payment.id, {
    event: "capture.without_seat",
    source: input.source,
    reason: result.reason,
    timestamp: now.toISOString(),
  });
  return { kind: "paid_without_seat", bookingStatus: result.status };
}
