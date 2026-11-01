import { describe, it, expect } from "vitest";
import {
  rupeesToPaise,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from "@/lib/razorpay";
import crypto from "crypto";

describe("Payment & Financials Security Engine", () => {
  it("converts rupees to paise accurately for Razorpay", () => {
    expect(rupeesToPaise(100)).toBe(10000);
    expect(rupeesToPaise(12500)).toBe(1250000);
    expect(rupeesToPaise(18000.5)).toBe(1800050);
  });

  it("verifies valid client-side HMAC signatures", () => {
    const testSecret = "test_razorpay_secret_key_12345";
    process.env.RAZORPAY_KEY_SECRET = testSecret;

    const orderId = "order_OxdTest123456";
    const paymentId = "pay_OxdTest789012";

    const validSignature = crypto
      .createHmac("sha256", testSecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const isValid = verifyPaymentSignature({
      orderId,
      paymentId,
      signature: validSignature,
    });

    expect(isValid).toBe(true);
  });

  it("rejects forged or tampered payment signatures", () => {
    const testSecret = "test_razorpay_secret_key_12345";
    process.env.RAZORPAY_KEY_SECRET = testSecret;

    const isValid = verifyPaymentSignature({
      orderId: "order_OxdTest123456",
      paymentId: "pay_OxdTest789012",
      signature: "0000000000000000000000000000000000000000000000000000000000000000",
    });

    expect(isValid).toBe(false);
  });

  it("validates server-side webhook signatures with raw payload bytes", () => {
    const webhookSecret = "test_webhook_secret_oxd_999";
    process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_123", order_id: "order_123" } } },
    });

    const validSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawPayload)
      .digest("hex");

    const isValid = verifyWebhookSignature({
      rawBody: rawPayload,
      signature: validSignature,
    });

    expect(isValid).toBe(true);

    // Tampered payload fails verification
    const tamperedPayload = rawPayload + " ";
    const isTamperedValid = verifyWebhookSignature({
      rawBody: tamperedPayload,
      signature: validSignature,
    });
    expect(isTamperedValid).toBe(false);
  });
});
