/**
 * POST /api/payments/create-order
 *
 * Creates a Razorpay Order for an existing PENDING booking.
 * Returns the order details the client needs to open the Razorpay checkout SDK.
 *
 * Flow:
 *  1. Verify booking exists and is PENDING
 *  2. Create Razorpay order (idempotent via receipt = bookingNumber)
 *  3. Create Payment row (INITIATED) with gatewayOrderId
 *  4. Update Booking status to PAYMENT_INITIATED
 *  5. Return order details to client
 */
import { sharesOf } from "@/lib/split-pay";
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getRazorpay, rupeesToPaise } from "@/lib/razorpay";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, serverError } from "@/lib/api";
import crypto from "crypto";

import { hasBookingAccess } from "@/lib/booking-access";
export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.bookingNumber) {
      return err("bookingNumber is required");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const rz = getRazorpay();
    if (!rz) return serverError("Payment gateway not configured");

    // ── Fetch booking ──────────────────────────────────────
    const booking = await prisma.booking.findUnique({
      where: { bookingNumber: body.bookingNumber },
      include: { package: { select: { name: true } } },
    });

    if (!booking) return notFound("Booking not found");

    // Access: owner, admin, or the holder of this booking's own token
    if (!hasBookingAccess(req, booking)) {
      return getAuthFromRequest(req)
        ? err("You do not own this booking", 403, "FORBIDDEN")
        : unauthorized();
    }

    // A split booking is paid share by share; a full order here would charge twice.
    if ((await sharesOf(prisma, booking.id))?.length) {
      return err("This booking is split between your group. Ask the team to take the rest of the payment.", 409, "SPLIT_BOOKING");
    }

    // ── Guard: only PENDING bookings can initiate payment ──
    if (booking.status !== "PENDING" && booking.status !== "PAYMENT_INITIATED") {
      return err(
        `Cannot initiate payment for booking in status: ${booking.status}`,
        409,
        "INVALID_BOOKING_STATUS"
      );
    }

    // ── The full total is the only amount that can be paid ──
    const payable = Number(booking.totalAmount);
    if (body.paymentType === "DEPOSIT") {
      return err("Bookings are paid in full", 400, "INVALID_AMOUNT");
    }
    if (body.amount !== undefined && body.amount !== null) {
      const requested = Number(body.amount);
      if (!Number.isFinite(requested) || Math.abs(requested - payable) > 1) {
        return err("Payment amount must match the booking total", 400, "INVALID_AMOUNT");
      }
    }
    const amountPaise = rupeesToPaise(payable);

    // ── Idempotency: reuse existing Razorpay order if already created ──
    const existingPayment = await prisma.payment.findFirst({
      where: { bookingId: booking.id, status: "INITIATED" },
      orderBy: { createdAt: "desc" },
    });

    // An older part-payment order is never reused.
    if (existingPayment?.gatewayOrderId && Math.abs(Number(existingPayment.amount) - payable) <= 1) {
      // Return existing order to let client retry checkout
      return ok({
        orderId: existingPayment.gatewayOrderId,
        amount: rupeesToPaise(Number(existingPayment.amount)),
        currency: "INR",
        bookingNumber: booking.bookingNumber,
        keyId: process.env.RAZORPAY_KEY_ID,
        prefill: {
          name: booking.leadName,
          email: booking.leadEmail,
          contact: booking.leadPhone,
        },
        notes: {
          bookingNumber: booking.bookingNumber,
          packageName: booking.package.name,
        },
      });
    }

    // ── Create Razorpay order ──────────────────────────────
    const idempotencyKey = crypto.randomUUID();

    let order: { id: string };
    try {
      order = await rz.orders.create({
        amount: amountPaise,
        currency: "INR",
        receipt: booking.bookingNumber, // unique per Razorpay order
        notes: {
          bookingNumber: booking.bookingNumber,
          packageName: booking.package.name,
          leadEmail: booking.leadEmail,
          paymentType: "FULL_PAYMENT",
        },
      });
    } catch (rzErr: any) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[payments/create-order] Dev mode mock order fallback:", rzErr?.message || rzErr?.error?.description);
        order = {
          id: `order_mock_${booking.bookingNumber.replace(/[^a-zA-Z0-9]/g, "")}_${Date.now().toString(36)}`,
        };
      } else {
        throw rzErr;
      }
    }

    // ── Persist Payment row + update Booking status ────────
    await prisma.$transaction([
      prisma.payment.create({
        data: {
          bookingId: booking.id,
          amount: payable,
          currency: "INR",
          status: "INITIATED",
          gatewayOrderId: order.id,
          idempotencyKey,
          eventLog: [
            {
              event: "order.created",
              timestamp: new Date().toISOString(),
              payload: { orderId: order.id, amount: amountPaise },
            },
          ],
        },
      }),
      prisma.booking.update({
        where: { id: booking.id },
        data: { status: "PAYMENT_INITIATED" },
      }),
    ]);

    return ok({
      orderId: order.id,
      amount: amountPaise,
      currency: "INR",
      bookingNumber: booking.bookingNumber,
      keyId: process.env.RAZORPAY_KEY_ID,
      prefill: {
        name: booking.leadName,
        email: booking.leadEmail,
        contact: booking.leadPhone,
      },
      notes: {
        bookingNumber: booking.bookingNumber,
        packageName: booking.package.name,
      },
    });
  } catch (e) {
    console.error("[payments/create-order]", e);
    return serverError();
  }
}
