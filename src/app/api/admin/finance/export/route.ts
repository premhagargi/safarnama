/**
 * GET /api/admin/finance/export?register=payments|refunds|invoices&from=YYYY-MM-DD&to=YYYY-MM-DD
 * A register for the accountant, as CSV. Logged like every export.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { csvCell } from "@/lib/admin/departures";
import { registerRows, type Register } from "@/lib/admin/finance";

export const dynamic = "force-dynamic";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams;
  const kind = (["payments", "refunds", "invoices"].includes(sp.get("register") ?? "") ? sp.get("register") : "payments") as Register;
  const from = DAY.test(sp.get("from") ?? "") ? sp.get("from")! : "2026-04-01";
  const to = DAY.test(sp.get("to") ?? "") ? sp.get("to")! : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const guard = await requireAdmin(req, { sensitive: true, logAs: `Exported ${kind} register ${from} to ${to}` });
  if (!guard.ok) return guard.response;
  try {
    const rows = await registerRows(guard.prisma, kind, from, to);
    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    return new NextResponse(csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="onex-${kind}-${from}-to-${to}.csv"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("[admin/finance/export]", e);
    return NextResponse.json({ success: false, error: "Couldn't make the register. Try again." }, { status: 500 });
  }
}
