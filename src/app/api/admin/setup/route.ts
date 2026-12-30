/**
 * GET /api/admin/setup   What the live site still needs: settings not filled in, SQL files not run.
 * Names and yes/no only, never a setting's value.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { settingsItems, sqlItems } from "@/lib/admin/setup-check";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    return ok({ settings: settingsItems(), sql: await sqlItems(prisma) });
  } catch (e) {
    console.error("[admin/setup]", e);
    return serverError();
  }
}
