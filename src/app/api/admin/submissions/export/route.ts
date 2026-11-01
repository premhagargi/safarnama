/**
 * GET /api/admin/submissions/export
 *
 * Streams a formatted CSV file of Explorer submissions for CRM / Founder review.
 * Headers: Content-Type: text/csv, Content-Disposition: attachment; filename=...
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

function escapeCsv(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  // CSV/formula injection: a cell starting with = + - @ (or tab/CR) is executed
  // as a formula by Excel and Sheets. Prefix an apostrophe so it stays text.
  if (/^[=+\-@\t\r]/.test(str) && !/^\+\d{6,15}$/.test(str)) str = "'" + str; // plain E.164 phone numbers are safe
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth || (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const prisma = getPrisma();
    if (!prisma) return new NextResponse("Database unavailable", { status: 503 });

    const submissions = await prisma.explorerSubmission.findMany({
      orderBy: { createdAt: "desc" },
      take: 10000,
    });

    const headers = [
      "ID",
      "Full Name",
      "Email",
      "Normalized Phone",
      "Raw Phone",
      "Gender",
      "DOB",
      "Life Chapter",
      "Life Chapter Other",
      "Dream Destination",
      "Custom Dream Destination",
      "Wishlist Destinations",
      "Interests",
      "Revealed Collectible",
      "Digital Pass Serial",
      "Referral Code",
      "Campaign ID",
      "Submitted At (UTC)",
    ];

    const rows = submissions.map((s) => [
      escapeCsv(s.id),
      escapeCsv(s.fullName),
      escapeCsv(s.email),
      escapeCsv(s.normalizedPhone),
      escapeCsv(s.rawPhone),
      escapeCsv(s.gender),
      escapeCsv(s.dob),
      escapeCsv(s.lifeChapter),
      escapeCsv(s.lifeChapterOther),
      escapeCsv(s.dreamDestination),
      escapeCsv(s.dreamDestinationCustom),
      escapeCsv(s.wishlistDestinations),
      escapeCsv(s.interests),
      escapeCsv(s.revealedDestination),
      escapeCsv(s.passSerial),
      escapeCsv(s.referralCode),
      escapeCsv(s.campaignId),
      escapeCsv(s.createdAt.toISOString()),
    ]);

    const csvContent = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const dateStr = new Date().toISOString().split("T")[0];

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="onex-explorer-leads-${dateStr}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[admin/submissions/export]", e);
    return new NextResponse("Server Error", { status: 500 });
  }
}
