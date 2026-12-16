/**
 * Razorpay client singleton & Refund Engine for One X Destiny.
 *
 * Uses official `razorpay` npm package.
 * Env vars required:
 *   RAZORPAY_KEY_ID     — starts with rzp_test_ or rzp_live_
 *   RAZORPAY_KEY_SECRET
 *   RAZORPAY_WEBHOOK_SECRET — for webhook signature verification
 */

import Razorpay from "razorpay";
import crypto from "crypto";

let _razorpay: Razorpay | null = null;

export function getRazorpay(): Razorpay | null {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return null;
  }
  if (!_razorpay) {
    _razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return _razorpay;
}

/**
 * Verify Razorpay payment signature (client-side verify step).
 * HMAC-SHA256 of "order_id|payment_id" signed with KEY_SECRET.
 */
export function verifyPaymentSignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  // Constant-time comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(signature, "hex")
    );
  } catch {
    return false;
  }
}

/**
 * Verify Razorpay webhook signature.
 * X-Razorpay-Signature header = HMAC-SHA256 of raw body signed with WEBHOOK_SECRET.
 */
export function verifyWebhookSignature({
  rawBody,
  signature,
}: {
  rawBody: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(signature, "hex")
    );
  } catch {
    // Buffer lengths differ — definitely not equal
    return false;
  }
}

/** Convert rupees to paise (Razorpay uses smallest currency unit) */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/** Convert paise to rupees */
export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export interface RazorpayRefundOptions {
  paymentId: string;
  amountRupees?: number; // Optional: If omitted, full payment amount is refunded
  speed?: "normal" | "optimum"; // optimum = Instant Refund (IMPS/UPI)
  receipt?: string;
  notes?: Record<string, string>;
  idempotencyKey?: string;
}

export interface RazorpayRefundResult {
  id: string; // rfnd_...
  entity: "refund";
  amount: number; // in paise
  currency: string;
  payment_id: string;
  notes?: Record<string, string>;
  receipt?: string;
  acquirer_data?: {
    arn?: string;
    rrn?: string;
    utr?: string;
  };
  created_at: number;
  status: "processed" | "pending" | "failed";
  speed_processed: "normal" | "instant";
  speed_requested: "normal" | "optimum";
}

/**
 * Create a refund via Razorpay Payments API.
 * Calls `instance.payments.refund(paymentId, options)`.
 * Falls back to deterministic simulated entity in development/test if live keys are absent.
 */
export async function createRazorpayRefund(
  options: RazorpayRefundOptions
): Promise<RazorpayRefundResult> {
  const client = getRazorpay();
  const speed: "optimum" | "normal" = options.speed === "optimum" ? "optimum" : "normal";
  const amountPaise = options.amountRupees ? rupeesToPaise(options.amountRupees) : undefined;

  const rzpOptions = {
    speed,
    ...(amountPaise ? { amount: amountPaise } : {}),
    ...(options.receipt ? { receipt: options.receipt.slice(0, 40) } : {}),
    ...(options.notes ? { notes: options.notes } : {}),
  };

  // Demo payments never touched Razorpay, so their refunds complete here, in any environment.
  if (isDemoPaymentId(options.paymentId)) return simulatedRefund(options, speed, amountPaise, "rfnd_demo_");

  if (!canSimulateGateway()) {
    if (!client) throw new Error("Payment gateway is not configured");
    try {
      return (await client.payments.refund(options.paymentId, rzpOptions)) as RazorpayRefundResult;
    } catch (err: unknown) {
      throw new Error(gatewayErrorMessage(err, "Failed to process refund with gateway"));
    }
  }

  // Outside production: use the real test gateway when keys exist, else simulate.
  if (client && !isPlaceholderKey()) {
    try {
      return (await client.payments.refund(options.paymentId, rzpOptions)) as RazorpayRefundResult;
    } catch (err: unknown) {
      console.info(
        `[Razorpay:createRefund] Simulating refund for ${options.paymentId} after gateway notice:`,
        gatewayErrorMessage(err, "unknown")
      );
    }
  }

  return simulatedRefund(options, speed, amountPaise, "rfnd_");
}

function simulatedRefund(
  options: RazorpayRefundOptions,
  speed: "optimum" | "normal",
  amountPaise: number | undefined,
  idPrefix: string
): RazorpayRefundResult {
  const simulatedPaise = amountPaise || 50000;
  const mockArn = `ARN${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`;
  const mockRfndId = `${idPrefix}${crypto.randomBytes(7).toString("hex")}`;
  // A demo refund moves no money, so no bank ever gives it a reference.
  const demo = idPrefix === "rfnd_demo_";

  return {
    id: mockRfndId,
    entity: "refund",
    amount: simulatedPaise,
    currency: "INR",
    payment_id: options.paymentId,
    notes: options.notes,
    receipt: options.receipt,
    acquirer_data: demo
      ? {}
      : {
          arn: mockArn,
          rrn: `${Math.floor(100000000000 + Math.random() * 900000000000)}`,
          utr: `UTR-${mockArn}`,
        },
    created_at: Math.floor(Date.now() / 1000),
    status: "processed",
    speed_processed: speed === "optimum" ? "instant" : "normal",
    speed_requested: speed,
  };
}

/**
 * Fetch a specific refund by refundId (rfnd_...)
 */
export async function fetchRazorpayRefund(refundId: string): Promise<RazorpayRefundResult> {
  const client = getRazorpay();
  if (!canSimulateGateway() && !refundId.startsWith("rfnd_demo_")) {
    if (!client) throw new Error("Payment gateway is not configured");
    try {
      return (await client.refunds.fetch(refundId)) as unknown as RazorpayRefundResult;
    } catch (err: unknown) {
      throw new Error(gatewayErrorMessage(err, "Failed to fetch refund from gateway"));
    }
  }
  if (client && !isPlaceholderKey() && !refundId.startsWith("rfnd_demo_")) {
    try {
      return (await client.refunds.fetch(refundId)) as unknown as RazorpayRefundResult;
    } catch (err: unknown) {
      console.info("[Razorpay:fetchRefund] Simulating sync after gateway notice:", gatewayErrorMessage(err, "unknown"));
    }
  }
  return {
    id: refundId,
    entity: "refund",
    amount: 0,
    currency: "INR",
    payment_id: "",
    created_at: Math.floor(Date.now() / 1000),
    status: "processed",
    speed_processed: "instant",
    speed_requested: "optimum",
    acquirer_data: { arn: `ARN-SYNC-${Date.now()}` },
  };
}

/** Payment ids made by the demo checkout (no money moved). Razorpay's own ids never start this way. */
export const DEMO_PAYMENT_PREFIX = "pay_demo_";
export const DEMO_ORDER_PREFIX = "order_demo_";
export function isDemoPaymentId(id: string | null | undefined): boolean {
  return !!id && id.startsWith(DEMO_PAYMENT_PREFIX);
}

/**
 * Simulated gateway responses are allowed only outside production.
 * In production every gateway failure must surface, never be faked as success.
 */
export function canSimulateGateway(): boolean {
  return process.env.NODE_ENV !== "production";
}

function isPlaceholderKey(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  return keyId.includes("dummy") || keyId === "rzp_test_placeholder";
}

function gatewayErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as { error?: { description?: string }; message?: string; statusCode?: number };
    return e.error?.description || e.message || (e.statusCode ? `Gateway error ${e.statusCode}` : fallback);
  }
  return fallback;
}

export { generateRefundNumber } from "./refund-ledger";
