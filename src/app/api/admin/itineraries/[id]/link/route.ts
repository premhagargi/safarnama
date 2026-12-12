/**
 * POST /api/admin/itineraries/:id/link   Make a new guest link. The old link stops
 * working at once, for when it went to the wrong person. Idempotency-Key required.
 */
import { NextRequest } from "next/server";
import { ok, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { generateShareToken, toDetail } from "@/lib/itinerary/server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  return withIdempotency(
    { prisma, scope: `admin.itinerary.link:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body: {}, required: true },
    async () => {
      try {
        const exists = await prisma.itinerary.findUnique({ where: { id }, select: { id: true } });
        if (!exists) return notFound("Itinerary");
        const row = await prisma.itinerary.update({
          where: { id },
          data: { shareToken: generateShareToken(), version: { increment: 1 }, updatedById: admin.id },
        });
        return ok({ itinerary: toDetail(row) });
      } catch (e) {
        console.error("[admin/itineraries/:id/link]", e);
        return serverError(publicErrorMessage(e, "Couldn't make a new link"));
      }
    }
  );
}
