/**
 * POST /api/support/booking-status
 *
 * Public guest self-service status verification for Bookings, Payments, and Refunds.
 * Securely requires booking reference + matching email or phone number.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.bookingNumber || !body?.identifier) {
      return err(
        "Please provide both your Booking Reference (e.g. OXD-BK-2026-00001) and registered email or phone.",
        400
      );
    }

    const bookingRef = String(body.bookingNumber).trim().toUpperCase();
    const identifier = String(body.identifier).trim().toLowerCase();
    const cleanDigits = identifier.replace(/\D/g, "");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database connection unavailable");

    const booking = await prisma.booking.findFirst({
      where: {
        OR: [
          { bookingNumber: bookingRef },
          { id: bookingRef },
        ],
      },
      include: {
        package: {
          select: {
            slug: true,
            name: true,
            destination: true,
            durationDays: true,
            durationNights: true,
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 3,
          select: {
            id: true,
            status: true,
            amount: true,
            currency: true,
            paymentMethod: true,
            gatewayPaymentId: true,
            createdAt: true,
          },
        },
        refunds: {
          orderBy: { createdAt: "desc" },
          take: 3,
          select: {
            id: true,
            refundNumber: true,
            gatewayRefundId: true,
            amount: true,
            currency: true,
            status: true,
            speed: true,
            arn: true,
            reason: true,
            policyApplied: true,
            deductionAmount: true,
            createdAt: true,
            processedAt: true,
            failureReason: true,
          },
        },
        tickets: {
          orderBy: { createdAt: "desc" },
          take: 3,
          select: {
            ticketNumber: true,
            subject: true,
            status: true,
            priority: true,
            createdAt: true,
          },
        },
      },
    });

    if (!booking) {
      return err(
        "No reservation matches this booking reference. Please check your confirmation email for the exact reference number.",
        404
      );
    }

    // Security check: identifier must match leadEmail OR leadPhone
    const bookingEmail = booking.leadEmail.toLowerCase();
    const bookingPhoneDigits = booking.leadPhone.replace(/\D/g, "");

    const emailMatches = identifier === bookingEmail;
    const phoneMatches =
      cleanDigits.length >= 4 &&
      (bookingPhoneDigits.includes(cleanDigits) ||
        bookingPhoneDigits.endsWith(cleanDigits));

    if (!emailMatches && !phoneMatches) {
      return err(
        "The email or phone number entered does not match the primary contact on this reservation. Please verify your contact details.",
        403
      );
    }

    // Format primary active refund if present
    const latestRefund = booking.refunds[0] || null;
    let bankGuidance: string | null = null;

    if (latestRefund) {
      if (latestRefund.status === "PROCESSED") {
        if (latestRefund.speed === "optimum") {
          bankGuidance = latestRefund.arn
            ? `Instant IMPS/UPI disbursement completed. Bank ARN: ${latestRefund.arn}. If not credited within 2 hours, share this ARN with your bank.`
            : "Instant disbursement initiated with the payment gateway. Funds reflect within 1–2 hours.";
        } else {
          bankGuidance = latestRefund.arn
            ? `Disbursed to your issuing bank via standard NEFT/clearing. Bank ARN: ${latestRefund.arn}. Normal bank settlement timeline is 3–5 working days.`
            : "Standard refund initiated with gateway. Bank clearance typically takes 3–5 business days.";
        }
      } else if (latestRefund.status === "PENDING") {
        bankGuidance =
          "Refund request approved by the expedition desk. Razorpay gateway transmission is currently in progress.";
      } else if (latestRefund.status === "FAILED") {
        bankGuidance =
          "Gateway transfer failed to settle to the destination account. Concierge desk has been alerted for manual NEFT reconciliation.";
      }
    }

    return ok({
      booking: {
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        travellers: booking.travellers,
        leadName: booking.leadName,
        leadEmail: booking.leadEmail,
        createdAt: booking.createdAt.toISOString(),
        package: {
          name: booking.package.name,
          destination: booking.package.destination,
          duration: `${booking.package.durationDays}D / ${booking.package.durationNights}N`,
          slug: booking.package.slug,
        },
        financials: {
          totalAmount: Number(booking.totalAmount),
          currency: "INR",
          payments: booking.payments.map((p) => ({
            id: p.id,
            status: p.status,
            amount: Number(p.amount),
            method: p.paymentMethod,
            gatewayPaymentId: p.gatewayPaymentId,
            date: p.createdAt.toISOString(),
          })),
        },
        refund: latestRefund
          ? {
              refundNumber: latestRefund.refundNumber,
              gatewayRefundId: latestRefund.gatewayRefundId,
              status: latestRefund.status,
              amount: Number(latestRefund.amount),
              deductionAmount: Number(latestRefund.deductionAmount),
              speed: latestRefund.speed,
              arn: latestRefund.arn,
              reason: latestRefund.reason,
              policyApplied: latestRefund.policyApplied,
              bankGuidance,
              createdAt: latestRefund.createdAt.toISOString(),
              processedAt: latestRefund.processedAt?.toISOString() || null,
              failureReason: latestRefund.failureReason,
            }
          : null,
        tickets: booking.tickets.map((t) => ({
          ticketNumber: t.ticketNumber,
          subject: t.subject,
          status: t.status,
          priority: t.priority,
          createdAt: t.createdAt.toISOString(),
        })),
      },
    });
  } catch (e) {
    console.error("[POST /api/support/booking-status]", e);
    return serverError();
  }
}
