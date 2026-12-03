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
import { getPrisma } from "@/lib/prisma";
import { verifyPaymentSignature } from "@/lib/razorpay";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, serverError } from "@/lib/api";

import { hasBookingAccess } from "@/lib/booking-access";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bookingNumber,
    } = body ?? {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !bookingNumber) {
      return err("razorpay_order_id, razorpay_payment_id, razorpay_signature, and bookingNumber are required");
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
      return getAuthFromRequest(req) ? err("Forbidden", 403, "FORBIDDEN") : unauthorized();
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
    const isValid = isMock || verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return err("Payment signature verification failed", 400, "SIGNATURE_INVALID");
    }

    // ── Find the Payment row ───────────────────────────────
    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: razorpay_order_id },
    });
    if (!payment) return notFound("Payment record not found");

    // ── Update payment + booking atomically ────────────────
    const now = new Date();
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "CAPTURED",
          gatewayPaymentId: razorpay_payment_id,
          gatewaySignature: razorpay_signature,
          eventLog: [
            ...((payment.eventLog as object[]) ?? []),
            {
              event: "payment.captured",
              timestamp: now.toISOString(),
              source: "client_verify",
              payload: { paymentId: razorpay_payment_id },
            },
          ],
        },
      }),
      prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: "CONFIRMED",
          confirmedAt: now,
          // seatsAvailable already decremented on booking creation;
          // just move count from onHold to confirmed
          package: {
            update: {
              seatsOnHold: { decrement: booking.travellers },
            },
          },
        },
      }),
    ]);

    return ok({
      bookingNumber,
      status: "CONFIRMED",
      confirmedAt: now.toISOString(),
    });
  } catch (e) {
    console.error("[payments/verify]", e);
    return serverError();
  }
}
