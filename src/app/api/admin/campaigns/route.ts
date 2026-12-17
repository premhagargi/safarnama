/**
 * GET /api/admin/campaigns   Results per campaign.
 *   days=7|30|90|365|all, credit=last|first, demo=1 to include demo bookings, format=csv to download.
 */
import { NextRequest, NextResponse } from "next/server";
import { ok, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { campaignReport } from "@/lib/admin/campaign-report";
import { sourceLabel } from "@/lib/campaign-sources";
import { toCsv } from "@/lib/admin/csv";
import { indiaDay } from "@/lib/attribution";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const sp = req.nextUrl.searchParams;
    const rawDays = sp.get("days") ?? "30";
    const days = rawDays === "all" ? null : ([7, 30, 90, 365].find((d) => String(d) === rawDays) ?? 30);
    const report = await campaignReport(guard.prisma, {
      days,
      credit: sp.get("credit") === "first" ? "first" : "last",
      includeDemo: sp.get("demo") === "1",
    });
    if (sp.get("format") !== "csv") return ok(report);
    const csv = toCsv([
      ["Source", "Medium", "Campaign", "Link clicks", "Visits", "Enquiries", "Bookings", "Paid bookings", "Paid (INR)", "Refunded (INR)", "Net (INR)"],
      ...report.rows.map((r) => [sourceLabel(r.source), r.medium, r.campaign, r.clicks, r.visits, r.enquiries, r.bookings, r.paidBookings, r.paid, r.refunded, r.net]),
    ]);
    return new NextResponse(`﻿${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="onex-campaigns-${indiaDay()}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[admin/campaigns]", e);
    return serverError(publicErrorMessage(e, "Couldn't load campaign results"));
  }
}
