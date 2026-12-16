/**
 * Test data clean-up.
 *
 * GET    → every address with its bookings and tickets (read only)
 * DELETE { keep: string[] }   removes the bookings and tickets on every other address;
 *                             needs an Idempotency-Key and at least one address to keep
 *
 * Super admins only. See src/lib/test-data.ts.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, err, serverError } from "@/lib/api";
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

  const body = (await req.json().catch(() => null)) as { keep?: unknown } | null;
  const keep = Array.isArray(body?.keep)
    ? [...new Set(body.keep.filter((e): e is string => typeof e === "string").map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, 500)
    : [];
  if (keep.length === 0) return err("Pick at least one address to keep", 422, "NOTHING_KEPT");

  return withIdempotency(
    { prisma, scope: "admin.test-data.remove", key: readIdempotencyKey(req.headers), userId: guard.admin.id, body: { keep: [...keep].sort() }, required: true },
    async () => {
      try {
        const removed = await removeTestData(prisma, keep);
        console.info(`[test-data] ${guard.admin.id} removed`, removed);
        return ok({ removed, ...(await previewTestData(prisma)) });
      } catch (e) {
        console.error("[test-data] remove failed", e);
        return serverError("Couldn't remove the test data. Some of it may be gone; check again.");
      }
    },
  );
}
