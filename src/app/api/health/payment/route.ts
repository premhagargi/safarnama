/**
 * GET /api/health/payment
 * Checks that Razorpay credentials are present and the key format is valid.
 * Does NOT make a live API call (to avoid rate-limit issues during health polling).
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuthFromRequest } from "@/lib/auth";
import { getRazorpay } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rz = getRazorpay();
  // Anyone may ask whether payments are up; only the team sees the mode and the webhook setting.
  const team = !!getAdminAuthFromRequest(req);

  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const hasWebhookSecret = !!process.env.RAZORPAY_WEBHOOK_SECRET;
  const mode = keyId.startsWith("rzp_live_")
    ? "live"
    : keyId.startsWith("rzp_test_")
    ? "test"
    : "unknown";

  if (!rz) {
    return NextResponse.json(
      team ? { status: "down", reason: "RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET not set", mode: "unconfigured" } : { status: "down" },
      { status: 503 }
    );
  }
  if (!team) return NextResponse.json({ status: "ok", timestamp: new Date().toISOString() });

  return NextResponse.json({
    status: "ok",
    mode,
    webhookSecretConfigured: hasWebhookSecret,
    timestamp: new Date().toISOString(),
  });
}
