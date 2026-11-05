/**
 * GET /api/admin/refunds
 * POST /api/admin/refunds
 *
 * Full-lifecycle refund management endpoint for ONE-X DESTINY CRM.
 * Integrates directly with Razorpay Refunds API (Normal & Instant speed),
 * updates payment ledger, booking status, and seat inventory.
 */

import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, unauthorized, forbidden, serverError } from "@/lib/api";
import {
  createRazorpayRefund,
  generateRefundNumber,
  rupeesToPaise,
} from "@/lib/razorpay";
import type { RefundReason, RefundStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const VALID_REASONS: RefundReason[] = [
  "GUEST_CANCELLATION",
  "EXPEDITION_RESCHEDULED",
  "FORCE_MAJEURE",
  "MEDICAL_EMERGENCY",
  "SEAT_ADJUSTMENT",
  "OPERATOR_GOODWILL",
  "DUPLICATE_PAYMENT",
  "OTHER",
];

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, parseInt(sp.get("page") ?? "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(sp.get("limit") ?? "25", 10)));
    const status = sp.get("status") as RefundStatus | null;
    const reason = sp.get("reason") as RefundReason | null;
    const speed = sp.get("speed")?.trim();
    const q = sp.get("q")?.trim();

    const where: any = {
      ...(status ? { status } : {}),
      ...(reason && VALID_REASONS.includes(reason) ? { reason } : {}),
      ...(speed ? { speed } : {}),
      ...(q
        ? {
            OR: [
              { refundNumber: { contains: q, mode: "insensitive" } },
              { gatewayRefundId: { contains: q, mode: "insensitive" } },
              { arn: { contains: q, mode: "insensitive" } },
              { booking: { bookingNumber: { contains: q, mode: "insensitive" } } },
              { booking: { leadName: { contains: q, mode: "insensitive" } } },
              { booking: { leadEmail: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [total, refunds, agg] = await Promise.all([
      prisma.refund.count({ where }),
      prisma.refund.findMany({
        where,
        include: {
          booking: {
            select: {
              bookingNumber: true,
              leadName: true,
              leadEmail: true,
              leadPhone: true,
              package: {
                select: { name: true, slug: true, destination: true },
              },
            },
          },
          payment: {
            select: {
              amount: true,
              gatewayPaymentId: true,
              paymentMethod: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.refund.aggregate({
        _sum: { amount: true, deductionAmount: true },
        _count: { id: true },
        where: { status: "PROCESSED" },
      }),
    ]);

    const formatted = refunds.map((r) => ({
      id: r.id,
      refundNumber: r.refundNumber,
      gatewayRefundId: r.gatewayRefundId,
      bookingNumber: r.booking.bookingNumber,
      leadName: r.booking.leadName,
      leadEmail: r.booking.leadEmail,
      packageName: r.booking.package.name,
      destination: r.booking.package.destination,
      amount: Number(r.amount),
      deductionAmount: Number(r.deductionAmount),
      originalPaymentAmount: Number(r.payment.amount),
      gatewayPaymentId: r.payment.gatewayPaymentId,
      paymentMethod: r.payment.paymentMethod,
      currency: r.currency,
      status: r.status,
      speed: r.speed,
      speedProcessed: r.speedProcessed,
      arn: r.arn,
      reason: r.reason,
      customReason: r.customReason,
      policyApplied: r.policyApplied,
      seatsRestored: r.seatsRestored,
      adminNotes: r.adminNotes,
      createdAt: r.createdAt.toISOString(),
      processedAt: r.processedAt?.toISOString() ?? null,
    }));

    return ok({
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      summary: {
        totalRefundedAmount: Number(agg._sum.amount ?? 0),
        totalDeductionsRetained: Number(agg._sum.deductionAmount ?? 0),
        totalRefundsCount: agg._count.id,
      },
      refunds: formatted,
    });
  } catch (e: any) {
    console.error("[admin/refunds GET]", e);
    return serverError(e.message || "Failed to list refunds");
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const body = await req.json().catch(() => null);
    if (!body) return err("Request body required");

    const {
      bookingNumber,
      paymentId,
      amount, // In INR (rupees)
      speed = "normal", // "normal" or "optimum"
      reason = "GUEST_CANCELLATION",
      customReason,
      policyApplied,
      deductionAmount = 0,
      restoreSeats = true,
      seatsToRestore = 1,
      adminNotes,
    } = body;

    if (!bookingNumber && !paymentId) {
      return err("Either bookingNumber or paymentId is required");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // 1. Locate Booking & Payment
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
      return err("Booking not found or has no captured payments to refund", 404);
    }

    const targetPayment = paymentId
      ? booking.payments.find((p) => p.id === paymentId)
      : booking.payments[0];

    if (!targetPayment) {
      return err("No captured payment found on this booking eligible for refund", 400);
    }

    const gatewayPaymentId = targetPayment.gatewayPaymentId;
    if (!gatewayPaymentId) {
      return err("Cannot refund payment: Missing gateway payment ID", 400);
    }

    // 2. Validate Amount
    const paymentAmount = Number(targetPayment.amount);
    const previouslyRefunded = targetPayment.refunds.reduce(
      (sum, r) => sum + Number(r.amount),
      0
    );
    const maxRefundable = Math.max(0, paymentAmount - previouslyRefunded);

    if (maxRefundable <= 0) {
      return err("This payment has already been completely refunded", 400);
    }

    const requestedAmount = typeof amount === "number" ? amount : maxRefundable;
    if (requestedAmount <= 0) {
      return err("Refund amount must be greater than zero", 400);
    }

    if (requestedAmount > maxRefundable) {
      return err(
        `Refund amount (₹${requestedAmount.toLocaleString("en-IN")}) exceeds remaining refundable balance of ₹${maxRefundable.toLocaleString("en-IN")}`,
        400
      );
    }

    const safeSeatsToRestore = restoreSeats
      ? Math.min(booking.travellers, Math.max(0, Number(seatsToRestore) || 1))
      : 0;

    const refundNumber = generateRefundNumber();
    const safeSpeed = speed === "optimum" ? "optimum" : "normal";

    // 3. Invoke Razorpay Refund API
    const rzpResult = await createRazorpayRefund({
      paymentId: gatewayPaymentId,
      amountRupees: requestedAmount,
      speed: safeSpeed,
      receipt: refundNumber,
      notes: {
        bookingNumber: booking.bookingNumber,
        refundNumber,
        reason: String(reason),
        initiatedBy: auth.sub,
      },
    });

    const isProcessed = rzpResult.status === "processed";
    const now = new Date();

    // 4. Atomic Database Updates in Transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create Refund record
      const refundRecord = await tx.refund.create({
        data: {
          refundNumber,
          gatewayRefundId: rzpResult.id,
          paymentId: targetPayment.id,
          bookingId: booking.id,
          amount: requestedAmount,
          currency: "INR",
          status: isProcessed ? "PROCESSED" : "PENDING",
          speed: safeSpeed,
          speedProcessed: rzpResult.speed_processed || safeSpeed,
          arn: rzpResult.acquirer_data?.arn ?? null,
          reason: VALID_REASONS.includes(reason as RefundReason)
            ? (reason as RefundReason)
            : "OTHER",
          customReason: customReason ? String(customReason).slice(0, 500) : null,
          policyApplied: policyApplied ? String(policyApplied).slice(0, 200) : null,
          deductionAmount: Number(deductionAmount) || 0,
          seatsRestored: safeSeatsToRestore,
          initiatedBy: auth.sub,
          adminNotes: adminNotes ? String(adminNotes).slice(0, 2000) : null,
          rawResponse: rzpResult as any,
          processedAt: isProcessed ? now : null,
        },
      });

      // Update Payment status & event log
      const newTotalRefunded = previouslyRefunded + requestedAmount;
      const isFullRefund = newTotalRefunded >= paymentAmount;

      const updatedPayment = await tx.payment.update({
        where: { id: targetPayment.id },
        data: {
          status: isFullRefund ? "REFUNDED" : "PARTIAL_REFUND",
          refundId: rzpResult.id,
          refundedAt: isFullRefund ? now : targetPayment.refundedAt,
          eventLog: [
            ...((targetPayment.eventLog as object[]) ?? []),
            {
              event: "refund.issued",
              refundNumber,
              gatewayRefundId: rzpResult.id,
              amount: requestedAmount,
              speed: safeSpeed,
              timestamp: now.toISOString(),
              adminId: auth.sub,
            },
          ],
        },
      });

      // Update Booking status
      let newBookingStatus = booking.status;
      if (isFullRefund) {
        newBookingStatus = "REFUNDED";
      }

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: newBookingStatus,
          ...(newBookingStatus === "REFUNDED" ? { cancelledAt: now } : {}),
        },
      });

      // Restore seats to package if requested
      if (safeSeatsToRestore > 0) {
        await tx.package.update({
          where: { id: booking.packageId },
          data: {
            seatsAvailable: { increment: safeSeatsToRestore },
          },
        });
      }

      return { refundRecord, updatedPayment, updatedBooking };
    });

    return ok({
      refund: {
        id: result.refundRecord.id,
        refundNumber: result.refundRecord.refundNumber,
        gatewayRefundId: result.refundRecord.gatewayRefundId,
        amount: Number(result.refundRecord.amount),
        currency: result.refundRecord.currency,
        status: result.refundRecord.status,
        speed: result.refundRecord.speed,
        speedProcessed: result.refundRecord.speedProcessed,
        arn: result.refundRecord.arn,
        reason: result.refundRecord.reason,
        seatsRestored: result.refundRecord.seatsRestored,
        processedAt: result.refundRecord.processedAt?.toISOString() ?? null,
      },
      payment: {
        id: result.updatedPayment.id,
        status: result.updatedPayment.status,
        gatewayPaymentId: result.updatedPayment.gatewayPaymentId,
      },
      booking: {
        bookingNumber: result.updatedBooking.bookingNumber,
        status: result.updatedBooking.status,
      },
    });
  } catch (e: any) {
    console.error("[admin/refunds POST]", e);
    return serverError(e.message || "Failed to execute refund");
  }
}
