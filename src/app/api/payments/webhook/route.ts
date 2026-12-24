/**
 * POST /api/payments/webhook
 *
 * Razorpay server-to-server webhook handler.
 * This is the AUTHORITATIVE payment confirmation path.
 * Razorpay retries this until it gets a 200 — must be fully idempotent.
 *
 * Supported events:
 *   payment.captured  → mark CONFIRMED
 *   payment.failed    → mark the attempt FAILED; the seat hold stays so the guest can retry
 *   refund.*          → sync the refund row, then recompute payment and booking
 *
 * CRITICAL: Raw body must be read as text for HMAC verification.
 * Do NOT use req.json() before verifying signature.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { rupeesToPaise, verifyWebhookSignature } from "@/lib/razorpay";
import { capturePayment } from "@/lib/payment-capture";
import { afterResponse, notifyBookingConfirmed } from "@/lib/whatsapp/outbox";
import { emailBookingConfirmed } from "@/lib/mail/journey";
import { pushBookingConfirmed, pushRefund } from "@/lib/push/events";
import { issueInvoiceFor } from "@/lib/invoice/issue";
import { appendPaymentEvent, generateRefundNumber, lockPayment, settlePaymentRefunds } from "@/lib/refund-ledger";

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

type Db = NonNullable<ReturnType<typeof getPrisma>>;

async function handlePaymentCaptured(
  prisma: Db,
  entity: Record<string, unknown> | undefined,
  event: string,
  rawPayload: Record<string, unknown>
) {
  if (!entity) return;
  const orderId = String(entity.order_id ?? "");
  const gatewayPaymentId = String(entity.id ?? "");
  if (!orderId || !gatewayPaymentId) return;

  const payment = await prisma.payment.findUnique({ where: { gatewayOrderId: orderId }, select: { id: true, amount: true } });
  if (!payment) {
    console.warn("[webhook] No payment found for order:", orderId);
    return;
  }

  const capturedPaise = Number(entity.amount ?? 0);
  const expectedPaise = rupeesToPaise(Number(payment.amount));
  if (!Number.isFinite(capturedPaise) || capturedPaise < expectedPaise) {
    console.warn(`[webhook] Captured amount (${capturedPaise}) < expected (${expectedPaise}) for order ${orderId}`);
    return;
  }

  const outcome = await prisma.$transaction((tx) =>
    capturePayment(tx, {
      paymentRowId: payment.id,
      gatewayPaymentId,
      method: typeof entity.method === "string" ? entity.method : null,
      source: "webhook",
      payload: { event, paymentId: gatewayPaymentId, orderId, amount: capturedPaise, raw: rawPayload },
    })
  );
  if (outcome.kind !== "confirmed") {
    console.warn("[webhook] capture outcome", orderId, outcome);
    return;
  }
  // Same dedupe key as the client's verify call, so the guest hears once.
  const { bookingId } = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id }, select: { bookingId: true } });
  afterResponse("booking confirmed", () => notifyBookingConfirmed(prisma, bookingId));
    afterResponse("booking email", () => emailBookingConfirmed(prisma, bookingId));
  afterResponse("booking on the phone", () => pushBookingConfirmed(prisma, bookingId));
  afterResponse("invoice", () => issueInvoiceFor(prisma, bookingId));
}

/**
 * A failed attempt is not the end of the booking: the guest can retry within
 * the hold window, so the seats stay held. Lapsed holds are released by
 * expireLapsedHolds, never here.
 */
async function handlePaymentFailed(prisma: Db, entity: Record<string, unknown> | undefined, rawPayload: Record<string, unknown>) {
  if (!entity) return;
  const orderId = String(entity.order_id ?? "");
  const reason = typeof entity.error_description === "string" ? entity.error_description : "Payment failed";
  const payment = await prisma.payment.findUnique({ where: { gatewayOrderId: orderId }, select: { id: true } });
  if (!payment) return;

  await prisma.$transaction(async (tx) => {
    await lockPayment(tx, payment.id);
    // Never downgrade a payment that has already been captured or refunded.
    const res = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: ["INITIATED", "AUTHORIZED", "FAILED"] } },
      data: { status: "FAILED", failureReason: reason.slice(0, 500) },
    });
    if (res.count === 1) {
      await appendPaymentEvent(tx, payment.id, {
        event: "payment.failed",
        source: "webhook",
        timestamp: new Date().toISOString(),
        reason,
        paymentId: (rawPayload as { payload?: { payment?: { entity?: { id?: string } } } }).payload?.payment?.entity?.id ?? null,
      });
    }
  });
}

/**
 * Refund events. The refund row is found by gateway id, or by the refund number
 * we put in the notes (covers the race where the webhook beats our own write).
 * Payment and booking state are then recomputed from all refund rows, so
 * retries and out-of-order events converge.
 */
async function handleRefund(prisma: Db, rawPayload: Record<string, unknown>, event: string) {
  const refundEntity = ((rawPayload.payload as Record<string, unknown>)?.refund as Record<string, unknown> | undefined)?.entity as
    | Record<string, unknown>
    | undefined;
  if (!refundEntity) return;

  const gatewayRefundId = String(refundEntity.id ?? "");
  const gatewayPaymentId = String(refundEntity.payment_id ?? "");
  if (!gatewayRefundId || !gatewayPaymentId) return;
  const notes = (refundEntity.notes ?? {}) as Record<string, unknown>;
  const refundNumber = typeof notes.refundNumber === "string" ? notes.refundNumber : null;
  const statusStr = String(refundEntity.status ?? "").toLowerCase();
  const isFailed = event === "refund.failed" || statusStr === "failed";
  const isProcessed = event === "refund.processed" || statusStr === "processed";
  const arn = (refundEntity.acquirer_data as Record<string, string> | undefined)?.arn ?? null;
  const speed = String(refundEntity.speed_processed ?? refundEntity.speed_requested ?? "normal");

  const payment = await prisma.payment.findUnique({ where: { gatewayPaymentId }, select: { id: true, bookingId: true } });
  if (!payment) return;

  await prisma.$transaction(async (tx) => {
    await lockPayment(tx, payment.id);
    const now = new Date();
    const existing = await tx.refund.findFirst({
      where: {
        paymentId: payment.id,
        OR: [{ gatewayRefundId }, ...(refundNumber ? [{ refundNumber }] : [])],
      },
    });
    const status = isFailed ? "FAILED" : isProcessed ? "PROCESSED" : existing?.status === "PROCESSED" ? "PROCESSED" : "PENDING";

    if (existing) {
      await tx.refund.update({
        where: { id: existing.id },
        data: {
          gatewayRefundId,
          status,
          arn: arn ?? existing.arn,
          speedProcessed: speed,
          processedAt: status === "PROCESSED" ? existing.processedAt ?? now : existing.processedAt,
          rawResponse: refundEntity as Prisma.InputJsonObject,
          ...(isFailed ? { failureReason: String(refundEntity.error_description ?? "Refund failed").slice(0, 500) } : {}),
        },
      });
    } else {
      // A refund made outside the CRM (for example in the Razorpay dashboard).
      await tx.refund.create({
        data: {
          refundNumber: generateRefundNumber(now),
          gatewayRefundId,
          paymentId: payment.id,
          bookingId: payment.bookingId,
          amount: Math.round(Number(refundEntity.amount ?? 0)) / 100,
          currency: "INR",
          status,
          speed,
          speedProcessed: speed,
          arn,
          reason: "OTHER",
          policyApplied: "Issued outside the CRM (synced from Razorpay)",
          initiatedBy: "WEBHOOK",
          rawResponse: refundEntity as Prisma.InputJsonObject,
          processedAt: status === "PROCESSED" ? now : null,
          ...(isFailed ? { failureReason: String(refundEntity.error_description ?? "Refund failed").slice(0, 500) } : {}),
        },
      });
    }

    await settlePaymentRefunds(tx, payment.id, now);
    await appendPaymentEvent(tx, payment.id, { event, gatewayRefundId, status, source: "webhook", timestamp: now.toISOString() });
  });
  if (isProcessed && !isFailed) {
    afterResponse("refund on the phone", async () => {
      const refund = await prisma.refund.findFirst({ where: { paymentId: payment.id, gatewayRefundId }, select: { id: true } });
      if (refund) await pushRefund(prisma, refund.id);
    });
  }
}
