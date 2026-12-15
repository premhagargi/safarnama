/**
 * Seat recount: checks and repairs package seat counters against the bookings.
 *
 * GET   → { count, lines }            packages whose counters are off (read only)
 * POST                                rewrites those counters; needs an Idempotency-Key
 *
 * Super admins only. See src/lib/seat-recount.ts for the rule.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { findSeatDrift, fixSeatDrift } from "@/lib/seat-recount";
import { expireLapsedHolds } from "@/lib/seat-ledger";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req, { superAdminOnly: true });
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    const lines = await findSeatDrift(prisma);
    return ok({ count: lines.length, lines: lines.slice(0, 50) });
  } catch (e) {
    console.error("[seat-recount] check failed", e);
    return serverError("Couldn't check the seat counts");
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req, { superAdminOnly: true });
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");

  return withIdempotency(
    { prisma, scope: "admin.seat-recount.fix", key: readIdempotencyKey(req.headers), userId: guard.admin.id, body: {}, required: true },
    async () => {
      try {
        // Holds whose payment window has passed give their seats back first, so they aren't counted as held.
        await expireLapsedHolds(prisma, { limit: 500 }).catch((e) => console.error("[seat-recount] releasing lapsed holds failed", e));
        const { fixed, skipped } = await fixSeatDrift(prisma);
        const left = await findSeatDrift(prisma);
        console.info(`[seat-recount] ${guard.admin.id} fixed ${fixed.length} package(s), skipped ${skipped}`);
        return ok({ fixed: fixed.length, skipped, count: left.length, lines: left.slice(0, 50) });
      } catch (e) {
        console.error("[seat-recount] fix failed", e);
        return serverError("Couldn't fix the seat counts");
      }
    }
  );
}
