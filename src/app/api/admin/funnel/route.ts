/**
 * GET /api/admin/funnel?days=30
 * Per trip, for the last 7, 30 or 90 days: trip page views, checkouts opened,
 * bookings made and paid (demo payments counted apart). Any staff member.
 */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { funnelReport } from "@/lib/funnel";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const asked = Number(new URL(req.url).searchParams.get("days"));
  const days = [7, 30, 90].includes(asked) ? asked : 30;
  try {
    return ok({ days, ...(await funnelReport(guard.prisma, days)) });
  } catch (e) {
    console.error("[admin/funnel]", e);
    return serverError();
  }
}
