/**
 * Test data clean-up.
 *
 * GET    → what would be removed and what stays (read only)
 * DELETE   removes the bookings, tickets and accounts on test addresses; needs an Idempotency-Key
 *
 * Super admins only. See src/lib/test-data.ts for which addresses count as test ones.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { previewTestData, removeTestData } from "@/lib/test-data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req, { superAdminOnly: true });
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    return ok(await previewTestData(prisma));
  } catch (e) {
    console.error("[test-data] preview failed", e);
    return serverError("Couldn't check for test data");
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin(req, { superAdminOnly: true });
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");

  return withIdempotency(
    { prisma, scope: "admin.test-data.remove", key: readIdempotencyKey(req.headers), userId: guard.admin.id, body: {}, required: true },
    async () => {
      try {
        const removed = await removeTestData(prisma);
        console.info(`[test-data] ${guard.admin.id} removed`, removed);
        return ok({ removed, ...(await previewTestData(prisma)) });
      } catch (e) {
        console.error("[test-data] remove failed", e);
        return serverError("Couldn't remove the test data. Some of it may be gone; check again.");
      }
    },
  );
}
