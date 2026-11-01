/**
 * Razorpay client singleton for ONE-X-DESTINY.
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
  return crypto.timingSafeEqual(
    Buffer.from(expected, "hex"),
    Buffer.from(signature, "hex")
  );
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
