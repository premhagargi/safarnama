/**
 * POST /api/support/booking-status
 *
 * Public guest self-service status verification for Bookings, Payments, and Refunds.
 * Securely requires booking reference + matching email or phone number.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { packageLabel } from "@/lib/departure-label";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sharedOver } from "@/lib/shared-limit";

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

    const limit = checkRateLimit(`booking-status:${getClientIp(req)}`, 10, 15 * 60_000);
    if (!limit.allowed) {
      return err(`Too many tries. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`, 429, "RATE_LIMITED");
    }

    // Across every server too: a reference can't be tried against many contacts, nor a network
    // run through many references (references are guessable, a contact alone isn't proof).
    const byRef = await sharedOver(`booking-status:ref:${bookingRef}`, 5, 60 * 60_000);
    const byNetwork = await sharedOver(`booking-status:ip:${getClientIp(req)}`, 10, 15 * 60_000);
    if (byRef.over || byNetwork.over) {
      return err("Too many tries. Try again in a while, or sign in to see your trips.", 429, "RATE_LIMITED");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database connection unavailable");

    const booking = await prisma.booking.findFirst({
      where: { bookingNumber: bookingRef },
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

    // The same answer for an unknown reference and a wrong contact, so references can't be probed.
    if (!booking) return err("That booking reference and contact don't match a reservation. Check both against your confirmation email.", 404, "NO_MATCH");

    // The contact must be the lead's full email or full phone number (last 10 digits).
    // A few digits are not enough: every Indian number contains "9198"-style runs.
    const emailMatches = identifier === booking.leadEmail.toLowerCase();
    const bookingDigits = booking.leadPhone.replace(/\D/g, "");
    const phoneMatches = cleanDigits.length >= 10 && bookingDigits.slice(-10) === cleanDigits.slice(-10);

    if (!emailMatches && !phoneMatches) return err("That booking reference and contact don't match a reservation. Check both against your confirmation email.", 404, "NO_MATCH");

    // Format primary active refund if present
    const latestRefund = booking.refunds[0] || null;
    let bankGuidance: string | null = null;

    // A demo refund moved no money, so there's no bank step and no bank reference.
    const demoRefund = Boolean(latestRefund?.gatewayRefundId?.startsWith("rfnd_demo_"));

    if (latestRefund) {
      if (latestRefund.status === "PROCESSED" && demoRefund) {
        bankGuidance = "This refund was recorded in demo mode, so no money moved.";
      } else if (latestRefund.status === "PROCESSED" && !latestRefund.gatewayRefundId) {
        // Paid back by the team directly (bank transfer, UPI, cash), not through the card network.
        bankGuidance = "We've paid this refund back to you directly. If you can't find it, reply to your confirmation email and we'll send the payment details.";
      } else if (latestRefund.status === "PROCESSED") {
        if (latestRefund.speed === "optimum") {
          bankGuidance = latestRefund.arn
            ? `Your instant refund has been sent. If it isn't in your account within 2 hours, give your bank this reference: ${latestRefund.arn}.`
            : "Your instant refund has been sent. It usually reaches your account within 1 to 2 hours.";
        } else {
          bankGuidance = latestRefund.arn
            ? `Your refund has been sent to your bank. It usually arrives in 3 to 5 working days. If it doesn't, give your bank this reference: ${latestRefund.arn}.`
            : "Your refund has been sent to your bank. It usually arrives in 3 to 5 working days.";
        }
      } else if (latestRefund.status === "PENDING") {
        bankGuidance = "We've approved your refund and are sending it to your bank now.";
      } else if (latestRefund.status === "FAILED") {
        bankGuidance =
          "Your bank couldn't accept this refund, so no money has moved yet. Our team can see this and will send it again. You don't need to do anything.";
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
          name: packageLabel(booking.package),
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
              arn: demoRefund ? null : latestRefund.arn,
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
