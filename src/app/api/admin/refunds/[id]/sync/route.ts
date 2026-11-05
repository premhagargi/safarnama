/**
 * POST /api/admin/refunds/[id]/sync
 *
 * Pulls latest refund status and bank reference numbers (ARN/RRN)
 * directly from Razorpay for live reconciliation.
 */

import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, forbidden, serverError } from "@/lib/api";
import { fetchRazorpayRefund } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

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
    });

    if (!refund) return notFound("Refund record not found");
    if (!refund.gatewayRefundId) return err("Refund has no gateway reference ID to sync");

    // Fetch from Razorpay
    const gatewayData = await fetchRazorpayRefund(refund.gatewayRefundId);
    const newStatus =
      gatewayData.status === "processed"
        ? "PROCESSED"
        : gatewayData.status === "failed"
        ? "FAILED"
        : "PENDING";
    const arn = gatewayData.acquirer_data?.arn || refund.arn;

    const updated = await prisma.refund.update({
      where: { id: refund.id },
      data: {
        status: newStatus,
        arn,
        speedProcessed: gatewayData.speed_processed || refund.speedProcessed,
        processedAt:
          newStatus === "PROCESSED" && !refund.processedAt
            ? new Date()
            : refund.processedAt,
        rawResponse: gatewayData,
      },
    });

    return ok({
      synced: true,
      refundNumber: updated.refundNumber,
      gatewayRefundId: updated.gatewayRefundId,
      status: updated.status,
      arn: updated.arn,
      speedProcessed: updated.speedProcessed,
    });
  } catch (e: any) {
    console.error("[admin/refunds/[id]/sync POST]", e);
    return serverError(e.message || "Failed to sync refund with gateway");
  }
}
