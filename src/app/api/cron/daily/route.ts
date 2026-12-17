/**
 * GET /api/cron/daily   Once a day (vercel.json): review emails, then clear old visits.
 * Needs `Authorization: Bearer $CRON_SECRET`, which Vercel Cron sends by itself.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { purgeOldVisits } from "@/lib/attribution";
import { runReviewRequests } from "@/lib/reviews/requests";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

export async function GET(req: NextRequest) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  if (!prisma) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  // One failing job doesn't stop the other, but the run still reports it.
  const [reviews, visits] = await Promise.allSettled([runReviewRequests(prisma), purgeOldVisits(prisma)]);
  for (const r of [reviews, visits]) if (r.status === "rejected") console.error("[cron/daily]", r.reason);
  const failed = reviews.status === "rejected" || visits.status === "rejected";
  return NextResponse.json(
    {
      reviewRequests: reviews.status === "fulfilled" ? reviews.value : "failed",
      oldVisitsCleared: visits.status === "fulfilled" ? visits.value : "failed",
    },
    { status: failed ? 500 : 200 }
  );
}
