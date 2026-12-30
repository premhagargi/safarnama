/**
 * GET  /api/admin/refunds   List refunds (paginated, filterable).
 * POST /api/admin/refunds   Issue a refund through Razorpay.
 *
 * Money safety for POST:
 *  1. Idempotency-Key is required: a double click or a retried request replays
 *     the first answer instead of refunding twice.
 *  2. Under a row lock on the payment, a PENDING refund is reserved before the
 *     gateway is called, so two admins can never refund the same balance.
 *  3. If the gateway refuses, the reservation is marked FAILED and the balance
 *     is free again. If the gateway accepts, the row is finalised and the
 *     payment/booking state is recomputed from the refund rows (seats return once).
 */
import { NextRequest } from "next/server";
import type { Prisma, RefundReason, RefundStatus } from "@prisma/client";
import { ok, err, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { releaseStaleDemoReservations } from "@/lib/refund-ledger";
import { issueRefund, REFUND_REASONS as REASONS } from "@/lib/issue-refund";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { packageLabel } from "@/lib/departure-label";

export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

const STATUSES: readonly RefundStatus[] = ["PENDING", "PROCESSED", "FAILED"];
const SPEEDS = ["normal", "optimum", "offline"] as const;

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    await releaseStaleDemoReservations(prisma);
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const status = pickEnum(sp.get("status"), STATUSES);
    const reason = pickEnum(sp.get("reason"), REASONS);
    const speed = pickEnum(sp.get("speed"), SPEEDS);
    const q = sp.get("q")?.trim().slice(0, 100);

    const where: Prisma.RefundWhereInput = {
      ...(status ? { status } : {}),
      ...(reason ? { reason } : {}),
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

    const [total, refunds, processed, pending] = await Promise.all([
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
              userId: true,
              package: { select: { name: true, slug: true, destination: true } },
            },
          },
          payment: { select: { amount: true, gatewayPaymentId: true, paymentMethod: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take: limit,
      }),
      prisma.refund.aggregate({
        _sum: { amount: true, deductionAmount: true },
        _count: { id: true },
        where: { status: "PROCESSED" },
      }),
      prisma.refund.aggregate({ _sum: { amount: true }, _count: { id: true }, where: { status: "PENDING" } }),
    ]);

    return ok({
      ...pageMeta(total, page, limit),
      summary: {
        totalRefundedAmount: Number(processed._sum.amount ?? 0),
        totalDeductionsRetained: Number(processed._sum.deductionAmount ?? 0),
        totalRefundsCount: processed._count.id,
        pendingCount: pending._count.id,
        pendingAmount: Number(pending._sum.amount ?? 0),
      },
      refunds: refunds.map((r) => ({
        id: r.id,
        refundNumber: r.refundNumber,
        gatewayRefundId: r.gatewayRefundId,
        bookingNumber: r.booking.bookingNumber,
        customerId: r.booking.userId,
        leadName: r.booking.leadName,
        leadEmail: r.booking.leadEmail,
        packageName: packageLabel(r.booking.package),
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
        failureReason: r.failureReason,
        createdAt: r.createdAt.toISOString(),
        processedAt: r.processedAt?.toISOString() ?? null,
      })),
    });
  } catch (e) {
    console.error("[admin/refunds GET]", e);
    return serverError(publicErrorMessage(e, "Failed to list refunds"));
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req, { sensitive: true });
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return err("Request body required");

  return withIdempotency(
    { prisma, scope: "admin.refund.create", key: readIdempotencyKey(req.headers), userId: admin.id, body, required: true },
    () => issueRefund(prisma, admin.id, body)
  );
}

