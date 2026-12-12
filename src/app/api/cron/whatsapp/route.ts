/**
 * GET /api/cron/whatsapp   Payment reminders for seat holds about to lapse,
 * and any message the after-response step didn't reach.
 *
 * Holds last 15 minutes, so this needs calling every few minutes. Vercel's
 * Hobby plan runs crons once a day, so point an outside scheduler at it
 * with `Authorization: Bearer $CRON_SECRET`.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { remindUnpaidHolds, sweepStuck } from "@/lib/whatsapp/outbox";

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
  try {
    const now = new Date();
    const reminders = await remindUnpaidHolds(prisma, now);
    const swept = await sweepStuck(prisma, now);
    return NextResponse.json({ reminders, ...swept });
  } catch (e) {
    console.error("[cron/whatsapp]", e);
    return NextResponse.json({ error: "Run failed" }, { status: 500 });
  }
}
