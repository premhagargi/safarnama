/** GET /api/admin/auth/me: the signed-in team member, with the role read from the database. */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const g = await requireAdmin(req);
  if (!g.ok) return g.response;
  return ok({ id: g.admin.id, email: g.admin.email, name: g.admin.name, role: g.admin.role });
}
