/**
 * POST /api/payments/webhook
 *
 * Razorpay server-to-server webhook handler.
 * This is the AUTHORITATIVE payment confirmation path.
 * Razorpay retries this until it gets a 200 — must be fully idempotent.
 *
 * Supported events:
 *   payment.captured  → mark CONFIRMED
 *   payment.failed    → mark FAILED, release seats
 *   refund.created    → mark REFUNDED / PARTIAL_REFUND
 *
 * CRITICAL: Raw body must be read as text for HMAC verification.
 * Do NOT use req.json() before verifying signature.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { rupeesToPaise, verifyWebhookSignature } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

// Razorpay webhook events we handle
type RazorpayEvent =
  | "payment.captured"
  | "payment.failed"
  | "refund.created"
  | "refund.processed"
  | "refund.failed"
  | "refund.speed_changed"
  | "payment.authorized";

export async function POST(req: NextRequest) {
  // ── 1. Read raw body (required for signature verification) ──
  const rawBody = await req.text();

  // ── 2. Verify Razorpay webhook signature ──────────────────
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature({ rawBody, signature })) {
    console.warn("[webhook] Invalid signature from", req.headers.get("x-forwarded-for"));
    // Return 200 to stop Razorpay retrying — this is not a valid request from them
    return NextResponse.json({ received: false, reason: "invalid_signature" }, { status: 200 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ received: false, reason: "invalid_json" }, { status: 200 });
  }

  const event = payload.event as RazorpayEvent;
  const paymentPayload = (payload.payload as Record<string, unknown>)?.payment as
    | Record<string, unknown>
    | undefined;
  const entity = paymentPayload?.entity as Record<string, unknown> | undefined;

  const prisma = getPrisma();
  if (!prisma) {
    // Return 503 so Razorpay retries later when DB is up
    return NextResponse.json({ received: false }, { status: 503 });
  }

  try {
    switch (event) {
      case "payment.captured": {
        await handlePaymentCaptured(prisma, entity, event, payload);
        break;
      }
      case "payment.authorized": {
        console.log("[webhook] payment.authorized received, awaiting capture:", entity?.order_id);
        break;
      }
      case "payment.failed": {
        await handlePaymentFailed(prisma, entity, payload);
        break;
      }
      case "refund.created":
      case "refund.processed":
      case "refund.failed":
      case "refund.speed_changed": {
        await handleRefund(prisma, payload, event);
        break;
      }
      default: {
        // Unknown event — log and acknowledge
        console.log("[webhook] Unhandled event:", event);
      }
    }

    return NextResponse.json({ received: true, event });
  } catch (e) {
    console.error("[webhook] Processing error:", e);
    // Return 500 so Razorpay retries this event
    return NextResponse.json({ received: false }, { status: 500 });
  }
}

async function handlePaymentCaptured(
  prisma: ReturnType<typeof getPrisma>,
  entity: Record<string, unknown> | undefined,
  event: string,
  rawPayload: Record<string, unknown>
) {
  if (!entity || !prisma) return;

  const orderId = entity.order_id as string;
  const paymentId = entity.id as string;
  const method = entity.method as string | undefined;

  const payment = await prisma!.payment.findUnique({
    where: { gatewayOrderId: orderId },
    include: { booking: true },
  });

  if (!payment) {
    console.warn("[webhook] No payment found for order:", orderId);
    return;
  }

  // Idempotent: already confirmed
  if (payment.status === "CAPTURED") return;

  // Verify captured amount matches expected payment amount (paise)
  const capturedPaise = Number(entity.amount ?? 0);
  const expectedPaise = rupeesToPaise(Number(payment.amount));
  if (!Number.isFinite(capturedPaise) || capturedPaise < expectedPaise) {
    console.warn(
      `[webhook] Captured amount (${capturedPaise}) < expected (${expectedPaise}) for order ${orderId}`
    );
    return;
  }

  const now = new Date();
  await prisma!.$transaction([
    prisma!.payment.update({
      where: { id: payment.id },
      data: {
        status: "CAPTURED",
        gatewayPaymentId: paymentId,
        paymentMethod: method ?? null,
        eventLog: [
          ...((payment.eventLog as object[]) ?? []),
          {
            event,
            timestamp: now.toISOString(),
            source: "webhook",
            payload: rawPayload,
          },
        ],
      },
    }),
    prisma!.booking.update({
      where: { id: payment.bookingId },
      data: {
        status: "CONFIRMED",
        confirmedAt: now,
        package: {
          update: {
            seatsOnHold: {
              decrement: payment.booking.travellers,
            },
          },
        },
      },
    }),
  ]);
}

async function handlePaymentFailed(
  prisma: ReturnType<typeof getPrisma>,
  entity: Record<string, unknown> | undefined,
  rawPayload: Record<string, unknown>
) {
  if (!entity || !prisma) return;

  const orderId = entity.order_id as string;
  const reason = (entity.error_description as string) ?? "Payment failed";

  const payment = await prisma!.payment.findUnique({
    where: { gatewayOrderId: orderId },
    include: { booking: true },
  });

  if (!payment) return;
  if (payment.status === "FAILED") return; // Idempotent

  const now = new Date();
  await prisma!.$transaction([
    prisma!.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        failureReason: reason,
        eventLog: [
          ...((payment.eventLog as object[]) ?? []),
          {
            event: "payment.failed",
            timestamp: now.toISOString(),
            source: "webhook",
            payload: rawPayload,
          },
        ],
      },
    }),
    // Release the held seats back
    prisma!.package.update({
      where: { id: payment.booking.packageId },
      data: {
        seatsAvailable: { increment: payment.booking.travellers },
        seatsOnHold: { decrement: payment.booking.travellers },
      },
    }),
    prisma!.booking.update({
      where: { id: payment.bookingId },
      data: { status: "PENDING" }, // Allow retry
    }),
  ]);
}

async function handleRefund(
  prisma: ReturnType<typeof getPrisma>,
  rawPayload: Record<string, unknown>,
  event: string
) {
  if (!prisma) return;

  const refundPayload = (rawPayload.payload as Record<string, unknown>)?.refund as
    | Record<string, unknown>
    | undefined;
  const refundEntity = refundPayload?.entity as Record<string, unknown> | undefined;

  if (!refundEntity) return;

  const paymentId = refundEntity.payment_id as string;
  const refundId = refundEntity.id as string;
  const refundAmountPaise = Number(refundEntity.amount || 0);
  const refundAmountRupees = Math.round(refundAmountPaise) / 100;
  const speed = (refundEntity.speed_processed as string) || (refundEntity.speed_requested as string) || "normal";
  const acquirerData = refundEntity.acquirer_data as Record<string, string> | undefined;
  const arn = acquirerData?.arn || null;
  const statusStr = String(refundEntity.status || "").toLowerCase();

  const payment = await prisma.payment.findUnique({
    where: { gatewayPaymentId: paymentId },
    include: { booking: true, refunds: true },
  });

  if (!payment) return;

  const now = new Date();
  const existingRefund = await prisma.refund.findUnique({
    where: { gatewayRefundId: refundId },
  });

  const isFailed = event === "refund.failed" || statusStr === "failed";
  const isProcessed = event === "refund.processed" || statusStr === "processed";

  await prisma.$transaction(async (tx) => {
    // 1. Sync or Create Refund record
    if (existingRefund) {
      await tx.refund.update({
        where: { id: existingRefund.id },
        data: {
          status: isFailed ? "FAILED" : isProcessed ? "PROCESSED" : existingRefund.status,
          arn: arn || existingRefund.arn,
          speedProcessed: speed,
          processedAt: isProcessed && !existingRefund.processedAt ? now : existingRefund.processedAt,
          rawResponse: refundEntity as any,
          ...(isFailed ? { failureReason: (refundEntity.error_description as string) || "Refund failed" } : {}),
        },
      });
    } else {
      const year = now.getFullYear();
      const rand = Math.floor(10000 + Math.random() * 90000);
      await tx.refund.create({
        data: {
          refundNumber: `OXD-RF-${year}-${rand}`,
          gatewayRefundId: refundId,
          paymentId: payment.id,
          bookingId: payment.bookingId,
          amount: refundAmountRupees,
          currency: "INR",
          status: isFailed ? "FAILED" : isProcessed ? "PROCESSED" : "PENDING",
          speed,
          speedProcessed: speed,
          arn,
          reason: "GUEST_CANCELLATION",
          policyApplied: "Synced from Razorpay Webhook",
          initiatedBy: "WEBHOOK",
          rawResponse: refundEntity as any,
          processedAt: isProcessed ? now : null,
          ...(isFailed ? { failureReason: (refundEntity.error_description as string) || "Refund failed" } : {}),
        },
      });
    }

    // 2. If refund succeeded, update Payment and Booking
    if (!isFailed) {
      const priorRefundsTotal = payment.refunds
        .filter((r) => r.gatewayRefundId !== refundId)
        .reduce((sum, r) => sum + Number(r.amount), 0);
      const newTotalRefunded = priorRefundsTotal + refundAmountRupees;
      const isFullRefund = newTotalRefunded >= Number(payment.amount);

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: isFullRefund ? "REFUNDED" : "PARTIAL_REFUND",
          refundId,
          refundedAt: isFullRefund ? now : payment.refundedAt,
          eventLog: [
            ...((payment.eventLog as object[]) ?? []),
            {
              event,
              refundId,
              amount: refundAmountRupees,
              timestamp: now.toISOString(),
              source: "webhook",
            },
          ],
        },
      });

      if (isFullRefund) {
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { status: "REFUNDED", cancelledAt: now },
        });

        // Restore seats if full cancellation
        await tx.package.update({
          where: { id: payment.booking.packageId },
          data: {
            seatsAvailable: { increment: payment.booking.travellers },
          },
        });
      }
    }
  });
}
