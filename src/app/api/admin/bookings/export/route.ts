/**
 * GET /api/admin/bookings/export
 *
 * Streams a formatted CSV file of all bookings for finance & operations.
 * Requires ADMIN or SUPER_ADMIN.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { packageLabel } from "@/lib/departure-label";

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
    const guard = await requireAdmin(req, { sensitive: true, logAs: "Exported bookings (CSV)" });
    if (!guard.ok) return guard.response;

    const prisma = getPrisma();
    if (!prisma) return new NextResponse("Database unavailable", { status: 503 });

    const bookings = await prisma.booking.findMany({
      include: {
        package: { select: { slug: true, name: true, destination: true } },
        payments: {
          select: {
            status: true,
            gatewayPaymentId: true,
            paymentMethod: true,
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10000,
    });

    const headers = [
      "Booking Number",
      "Status",
      "Package Name",
      "Destination",
      "Travellers",
      "Total Amount (INR)",
      "Lead Name",
      "Lead Email",
      "Lead Phone",
      "Referral Code",
      "Payment Status",
      "Payment ID",
      "Payment Method",
      "Confirmed At",
      "Created At",
    ];

    const rows = bookings.map((b) => {
      const p = b.payments[0];
      return [
        escapeCsv(b.bookingNumber),
        escapeCsv(b.status),
        escapeCsv(packageLabel(b.package)),
        escapeCsv(b.package.destination),
        escapeCsv(b.travellers),
        escapeCsv(Number(b.totalAmount)),
        escapeCsv(b.leadName),
        escapeCsv(b.leadEmail),
        escapeCsv(b.leadPhone),
        escapeCsv(b.referralCode || "NONE"),
        escapeCsv(p?.status || "NO_PAYMENT"),
        escapeCsv(p?.gatewayPaymentId || ""),
        escapeCsv(p?.paymentMethod || ""),
        escapeCsv(b.confirmedAt?.toISOString() || ""),
        escapeCsv(b.createdAt.toISOString()),
      ];
    });

    const csvContent = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const dateStr = new Date().toISOString().split("T")[0];

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="onex-bookings-${dateStr}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[admin/bookings/export]", e);
    return new NextResponse("Server Error", { status: 500 });
  }
}
