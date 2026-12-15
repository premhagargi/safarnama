/**
 * POST /api/admin/refunds/[id]/sync
 *
 * Pulls the latest refund status and bank reference (ARN) from Razorpay, then
 * recomputes the payment and booking from the refund rows. Safe to call any
 * number of times.
 */
import { NextRequest } from "next/server";
import type { Prisma, RefundStatus } from "@prisma/client";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { fetchRazorpayRefund } from "@/lib/razorpay";
import { lockPayment, settlePaymentRefunds } from "@/lib/refund-ledger";

export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

function mapStatus(gateway: string | undefined): RefundStatus {
  if (gateway === "processed") return "PROCESSED";
  if (gateway === "failed") return "FAILED";
  return "PENDING";
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const { id } = await params;
    const refund = await prisma.refund.findFirst({
      where: { OR: [{ id }, { refundNumber: id }, { gatewayRefundId: id }] },
    });
    if (!refund) return notFound("Refund record not found");
    if (!refund.gatewayRefundId) return err("This refund never reached the gateway, so there is nothing to sync", 409);

    let gateway;
    try {
      gateway = await fetchRazorpayRefund(refund.gatewayRefundId);
    } catch (e) {
      return err(`Couldn't reach the payment gateway: ${e instanceof Error ? e.message : "unknown error"}`, 502);
    }

    const status = mapStatus(gateway.status);
    const updated = await prisma.$transaction(async (tx) => {
      await lockPayment(tx, refund.paymentId);
      const row = await tx.refund.update({
        where: { id: refund.id },
        data: {
          status,
          arn: gateway.acquirer_data?.arn ?? refund.arn,
          speedProcessed: gateway.speed_processed ?? refund.speedProcessed,
          processedAt: status === "PROCESSED" ? refund.processedAt ?? new Date() : refund.processedAt,
          rawResponse: gateway as unknown as Prisma.InputJsonObject,
        },
      });
      await settlePaymentRefunds(tx, refund.paymentId);
      return row;
    });

    return ok({
      synced: true,
      refundNumber: updated.refundNumber,
      gatewayRefundId: updated.gatewayRefundId,
      status: updated.status,
      arn: updated.arn,
      speedProcessed: updated.speedProcessed,
    });
  } catch (e) {
    console.error("[admin/refunds/[id]/sync POST]", e);
    return serverError(publicErrorMessage(e, "Failed to sync refund with gateway"));
  }
}
