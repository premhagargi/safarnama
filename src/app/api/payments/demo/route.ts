/**
 * POST /api/payments/demo
 *
 * The demo checkout, used while NEXT_PUBLIC_PAYMENTS_ENABLED is not "true".
 * It records a real Payment row and confirms the booking through the same
 * capture path as Razorpay, so the booking, seats, invoice, CRM and refunds
 * all behave exactly as they will with live payments. No money moves.
 *
 * Body: { bookingNumber: string }. The booking is always paid in full.
 * Safe to call twice: a second call on a paid booking returns the same result.
 */
import { NextRequest } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, serverError } from "@/lib/api";
import { hasBookingAccess } from "@/lib/booking-access";
import { capturePayment } from "@/lib/payment-capture";
import { DEMO_ORDER_PREFIX, DEMO_PAYMENT_PREFIX } from "@/lib/razorpay";
import { PAYMENTS_ENABLED } from "@/lib/payments-mode";
import { afterResponse, notifyBookingConfirmed } from "@/lib/whatsapp/outbox";
import { emailBookingConfirmed } from "@/lib/mail/journey";
import { pushBookingConfirmed } from "@/lib/push/events";
import { issueInvoiceFor } from "@/lib/invoice/issue";
import { sharesOf } from "@/lib/split-pay";

export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (PAYMENTS_ENABLED) return err("Demo payments are off while live payments are switched on.", 404, "NOT_FOUND");
  try {
    const body = await req.json().catch(() => null);
    const bookingNumber = typeof body?.bookingNumber === "string" ? body.bookingNumber.trim() : "";
    if (!bookingNumber) return err("bookingNumber is required");
    if (body?.paymentChoice === "deposit") return err("Bookings are paid in full", 400, "INVALID_AMOUNT");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const booking = await prisma.booking.findUnique({ where: { bookingNumber } });
    if (!booking) return notFound("Booking not found");
    if (!hasBookingAccess(req, booking)) {
      return getAuthFromRequest(req) ? err("You do not own this booking", 403, "FORBIDDEN") : unauthorized();
    }

    if (booking.status === "CONFIRMED" || booking.status === "COMPLETED") {
      return ok({ bookingNumber, status: booking.status, alreadyConfirmed: true });
    }
    if (booking.status !== "PENDING" && booking.status !== "PAYMENT_INITIATED") {
      return err(`This booking can't be paid for now (it is ${booking.status.toLowerCase()}).`, 409, "INVALID_BOOKING_STATUS");
    }

    // A split booking is paid share by share, so a full payment here would charge twice.
    const shares = await sharesOf(prisma, booking.id);
    if (shares?.length) return err("This booking is split between your group. Pay your share, or the rest, from your trip page.", 409, "SPLIT_BOOKING");

    const amount = Number(booking.totalAmount);
    const stamp = `${bookingNumber.replace(/[^a-zA-Z0-9]/g, "")}_${crypto.randomBytes(5).toString("hex")}`;

    const outcome = await prisma.$transaction(async (tx) => {
      // One open demo order per booking, so a double tap pays once.
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${booking.id} FOR UPDATE`;
      const open = await tx.payment.findFirst({
        where: { bookingId: booking.id, gatewayOrderId: { startsWith: DEMO_ORDER_PREFIX } },
        orderBy: { createdAt: "desc" },
        select: { id: true, gatewayPaymentId: true },
      });
      const payment =
        open ??
        (await tx.payment.create({
          data: {
            bookingId: booking.id,
            amount,
            currency: "INR",
            status: "INITIATED",
            gatewayOrderId: `${DEMO_ORDER_PREFIX}${stamp}`,
            idempotencyKey: crypto.randomUUID(),
            eventLog: [{ event: "order.created", source: "demo_checkout", timestamp: new Date().toISOString(), payload: { amount } }],
          },
          select: { id: true, gatewayPaymentId: true },
        }));
      return capturePayment(tx, {
        paymentRowId: payment.id,
        gatewayPaymentId: payment.gatewayPaymentId ?? `${DEMO_PAYMENT_PREFIX}${stamp}`,
        method: "demo",
        source: "client_verify",
        payload: { demo: true, note: "Demo checkout, no money moved" },
      });
    });

    if (outcome.kind === "mismatch") return err(outcome.reason, 409, "PAYMENT_MISMATCH");
    if (outcome.kind === "paid_without_seat") {
      return err("Those seats were released before the payment finished. Please start the booking again.", 409, "SEATS_RELEASED");
    }
    afterResponse("booking confirmed", () => notifyBookingConfirmed(prisma, booking.id));
    afterResponse("booking email", () => emailBookingConfirmed(prisma, booking.id));
    afterResponse("booking on the phone", () => pushBookingConfirmed(prisma, booking.id));
    afterResponse("invoice", () => issueInvoiceFor(prisma, booking.id));
    return ok({ bookingNumber, status: "CONFIRMED", alreadyConfirmed: outcome.alreadyConfirmed, amount });
  } catch (e) {
    console.error("[payments/demo]", e);
    return serverError("We couldn't finish the payment. Nothing was charged. Please try again.");
  }
}
