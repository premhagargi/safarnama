/**
 * POST /api/payments/verify
 *
 * Called by the client immediately after Razorpay checkout success.
 * Verifies the HMAC signature and marks the payment/booking as CONFIRMED.
 *
 * IMPORTANT: This is the CLIENT-SIDE verification path.
 * The webhook (/api/payments/webhook) is the authoritative server-side path.
 * Both must succeed independently — the first one wins (idempotent).
 *
 * Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingNumber }
 */
import { NextRequest } from "next/server";
import { afterResponse, notifyBookingConfirmed } from "@/lib/whatsapp/outbox";
import { emailBookingConfirmed } from "@/lib/mail/journey";
import { pushBookingConfirmed } from "@/lib/push/events";
import { issueInvoiceFor } from "@/lib/invoice/issue";
import { getPrisma } from "@/lib/prisma";
import { verifyPaymentSignature } from "@/lib/razorpay";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, serverError } from "@/lib/api";

import { hasBookingAccess } from "@/lib/booking-access";
import { capturePayment } from "@/lib/payment-capture";
export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bookingNumber,
    } = body ?? {};

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !bookingNumber
    ) {
      return err(
        "razorpay_order_id, razorpay_payment_id, razorpay_signature, and bookingNumber are required",
      );
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // ── Auth ───────────────────────────────────────────────
    // ── Booking lookup ─────────────────────────────────────
    const booking = await prisma.booking.findUnique({
      where: { bookingNumber },
    });
    if (!booking) return notFound("Booking not found");

    // Verify access: owner, admin, or the holder of this booking's own token
    if (!hasBookingAccess(req, booking)) {
      return getAuthFromRequest(req)
        ? err("Forbidden", 403, "FORBIDDEN")
        : unauthorized();
    }

    // ── Idempotency: already confirmed ────────────────────
    if (booking.status === "CONFIRMED") {
      return ok({ bookingNumber, status: "CONFIRMED", alreadyConfirmed: true });
    }

    // ── Signature verification ─────────────────────────────
    const isMock =
      process.env.NODE_ENV !== "production" &&
      typeof razorpay_order_id === "string" &&
      razorpay_order_id.startsWith("order_mock_");
    const isValid =
      isMock ||
      verifyPaymentSignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      });

    if (!isValid) {
      return err(
        "Payment signature verification failed",
        400,
        "SIGNATURE_INVALID",
      );
    }

    // ── Find the Payment row, and make sure it belongs to THIS booking ──
    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: razorpay_order_id },
      select: { id: true, bookingId: true },
    });
    if (!payment || payment.bookingId !== booking.id)
      return notFound("Payment record not found for this booking");

    const outcome = await prisma.$transaction((tx) =>
      capturePayment(tx, {
        paymentRowId: payment.id,
        gatewayPaymentId: String(razorpay_payment_id),
        signature: String(razorpay_signature),
        source: "client_verify",
      }),
    );

    if (outcome.kind === "mismatch")
      return err(outcome.reason, 409, "PAYMENT_MISMATCH");
    if (outcome.kind === "paid_without_seat") {
      return err(
        "Your payment went through, but the seats were released before it arrived. Our team will refund you in full.",
        409,
        "SEATS_RELEASED",
      );
    }
    if (outcome.kind === "confirmed") {
      afterResponse("booking confirmed", () =>
        notifyBookingConfirmed(prisma, booking.id),
      );
      afterResponse("booking email", () =>
        emailBookingConfirmed(prisma, booking.id),
      );
      afterResponse("booking on the phone", () => pushBookingConfirmed(prisma, booking.id));
      afterResponse("invoice", () => issueInvoiceFor(prisma, booking.id));
    }
    return ok({
      bookingNumber,
      status: "CONFIRMED",
      alreadyConfirmed: outcome.alreadyConfirmed,
    });
  } catch (e) {
    console.error("[payments/verify]", e);
    return serverError();
  }
}
