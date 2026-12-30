/** GET /api/admin/staff-log   The latest changes staff made in the CRM. Super admins only, once one exists. */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { ok } from "@/lib/api";
import { recentStaffActions } from "@/lib/admin/staff-log";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req, { sensitive: true });
  if (!guard.ok) return guard.response;
  const rows = await recentStaffActions(guard.prisma, 30);
  return ok({ ready: rows !== null, items: (rows ?? []).map((r) => ({ ...r, at: new Date(r.at).toISOString() })) });
}
