/**
 * GET /api/health
 * Master health endpoint — checks DB and payment gateway.
 */
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getRazorpay } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks: Record<string, "ok" | "degraded" | "down"> = {};

  // ── Database ──────────────────────────────────────────
  const prisma = getPrisma();
  if (!prisma) {
    checks.database = "down";
  } else {
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = "ok";
    } catch {
      checks.database = "down";
    }
  }

  // ── Razorpay (key config only — avoid live API call on health check) ──
  checks.payment_gateway = getRazorpay() ? "ok" : "down";

  const allOk = Object.values(checks).every((v) => v === "ok");

  return NextResponse.json(
    {
      status: allOk ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      services: checks,
    },
    { status: allOk ? 200 : 503 }
  );
}
