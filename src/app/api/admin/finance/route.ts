/** GET /api/admin/finance   Received, refunded and net money by month (real money only), plus demo totals apart. */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { monthlyFigures } from "@/lib/admin/finance";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req, { sensitive: true });
  if (!guard.ok) return guard.response;
  try {
    return ok({ months: await monthlyFigures(guard.prisma) });
  } catch (e) {
    console.error("[admin/finance]", e);
    return serverError();
  }
}
