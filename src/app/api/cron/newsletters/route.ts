/**
 * GET /api/cron/newsletters   Start due scheduled newsletters and keep running sends moving.
 * For Vercel Cron (or any scheduler): send `Authorization: Bearer $CRON_SECRET`.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { dispatchDue } from "@/lib/newsletter/dispatch";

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
    return NextResponse.json(await dispatchDue(prisma, 45_000));
  } catch (e) {
    console.error("[cron/newsletters]", e);
    return NextResponse.json({ error: "Dispatch failed" }, { status: 500 });
  }
}
