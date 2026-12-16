/**
 * GET /api/admin/refunds/[id]
 *
 * Detailed single refund inspection for CRM slide-over drawer & audit.
 */

import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { ok, notFound, serverError } from "@/lib/api";
import { packageLabel } from "@/lib/departure-label";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const refund = await prisma.refund.findFirst({
      where: {
        OR: [
          { id },
          { refundNumber: id },
          { gatewayRefundId: id },
        ],
      },
      include: {
        booking: {
          include: {
            package: true,
          },
        },
        payment: true,
      },
    });

    if (!refund) return notFound("Refund record not found");

    return ok({
      refund: {
        id: refund.id,
        refundNumber: refund.refundNumber,
        gatewayRefundId: refund.gatewayRefundId,
        amount: Number(refund.amount),
        currency: refund.currency,
        status: refund.status,
        speed: refund.speed,
        speedProcessed: refund.speedProcessed,
        arn: refund.arn,
        reason: refund.reason,
        customReason: refund.customReason,
        policyApplied: refund.policyApplied,
        deductionAmount: Number(refund.deductionAmount),
        seatsRestored: refund.seatsRestored,
        initiatedBy: refund.initiatedBy,
        adminNotes: refund.adminNotes,
        rawResponse: refund.rawResponse,
        createdAt: refund.createdAt.toISOString(),
        processedAt: refund.processedAt?.toISOString() ?? null,
      },
      booking: {
        id: refund.booking.id,
        bookingNumber: refund.booking.bookingNumber,
        leadName: refund.booking.leadName,
        leadEmail: refund.booking.leadEmail,
        leadPhone: refund.booking.leadPhone,
        status: refund.booking.status,
        totalAmount: Number(refund.booking.totalAmount),
        travellers: refund.booking.travellers,
        packageName: packageLabel(refund.booking.package),
        destination: refund.booking.package.destination,
      },
      payment: {
        id: refund.payment.id,
        gatewayPaymentId: refund.payment.gatewayPaymentId,
        gatewayOrderId: refund.payment.gatewayOrderId,
        amount: Number(refund.payment.amount),
        currency: refund.payment.currency,
        status: refund.payment.status,
        paymentMethod: refund.payment.paymentMethod,
        eventLog: refund.payment.eventLog,
      },
    });
  } catch (e) {
    console.error("[admin/refunds/[id] GET]", e);
    return serverError(publicErrorMessage(e, "Failed to fetch refund details"));
  }
}
