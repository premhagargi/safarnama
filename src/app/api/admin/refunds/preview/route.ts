/**
 * POST /api/admin/refunds/preview
 *
 * Pre-flight calculation & policy validation before executing a refund.
 * Calculates cancellation fee, refund percentage, departure timeline,
 * and remaining refundable balance.
 */

import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { ok, err, serverError } from "@/lib/api";
import { calculateRefundQuote } from "@/lib/refund-policy";
import { releaseStaleDemoReservations } from "@/lib/refund-ledger";
import { departureDates, packageLabel } from "@/lib/departure-label";

export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const body = await req.json().catch(() => null);
    if (!body) return err("Request body required");

    const {
      bookingNumber,
      paymentId,
      reason = "GUEST_CANCELLATION",
      isCustomOverride = false,
      customAmount,
      customDeduction = 0,
      seatsToCancel = 1,
    } = body;

    if (!bookingNumber && !paymentId) {
      return err("Either bookingNumber or paymentId is required");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // A demo refund that was cut short still holds its money; free it first.
    await releaseStaleDemoReservations(prisma, {
      booking: bookingNumber ? { bookingNumber } : { payments: { some: { id: paymentId } } },
    });

    // Fetch booking and payment details
    const booking = await prisma.booking.findFirst({
      where: bookingNumber
        ? { bookingNumber }
        : { payments: { some: { id: paymentId } } },
      include: {
        package: true,
        payments: {
          where: { status: { in: ["CAPTURED", "PARTIAL_REFUND"] } },
          include: {
            refunds: {
              where: { status: { in: ["PROCESSED", "PENDING"] } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!booking) {
      return err("Booking not found or has no captured payments", 404);
    }

    const payment = paymentId
      ? booking.payments.find((p) => p.id === paymentId)
      : booking.payments[0];

    if (!payment) {
      return err("No captured payment eligible for refund", 400);
    }

    // Calculate sum of existing refunds on this payment
    const totalPreviouslyRefunded = payment.refunds.reduce(
      (sum, r) => sum + Number(r.amount),
      0
    );

    const paymentTotal = Number(payment.amount);
    const remainingRefundable = Math.max(0, paymentTotal - totalPreviouslyRefunded);

    // Calculate policy quote
    const quote = calculateRefundQuote({
      totalPaidAmount: paymentTotal,
      remainingRefundable,
      // The departure's first day, read from the package slug; unknown slugs fall back to the earliest tier.
      departureDate: departureDates(booking.package.slug)?.start ?? null,
      bookedAt: booking.createdAt,
      reason,
      isCustomOverride: Boolean(isCustomOverride),
      customAmount: typeof customAmount === "number" ? customAmount : undefined,
      customDeduction: Number(customDeduction) || 0,
      totalSeats: booking.travellers,
      seatsToCancel: Number(seatsToCancel) || 1,
    });

    return ok({
      booking: {
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        leadName: booking.leadName,
        leadEmail: booking.leadEmail,
        status: booking.status,
        totalAmount: Number(booking.totalAmount),
        travellers: booking.travellers,
        packageName: packageLabel(booking.package),
      },
      payment: {
        id: payment.id,
        gatewayPaymentId: payment.gatewayPaymentId,
        amount: paymentTotal,
        previouslyRefunded: totalPreviouslyRefunded,
        remainingRefundable,
        status: payment.status,
        // Came in outside the gateway: the team pays it back and records how.
        offline: !payment.gatewayPaymentId,
      },
      quote,
    });
  } catch (e) {
    console.error("[admin/refunds/preview]", e);
    return serverError(publicErrorMessage(e, "Failed to calculate refund preview"));
  }
}
