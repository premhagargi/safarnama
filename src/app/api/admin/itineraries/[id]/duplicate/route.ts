/** POST /api/admin/itineraries/:id/duplicate   A new draft copy, with its own link. Idempotency-Key required. */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ok, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { ITINERARY_LIMITS } from "@/lib/itinerary/days";
import { generateItineraryReference, generateShareToken } from "@/lib/itinerary/server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  return withIdempotency(
    { prisma, scope: `admin.itinerary.duplicate:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body: {}, required: true },
    async () => {
      try {
        const src = await prisma.itinerary.findUnique({ where: { id } });
        if (!src) return notFound("Itinerary");
        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            const copy = await prisma.itinerary.create({
              data: {
                reference: generateItineraryReference(),
                shareToken: generateShareToken(),
                title: `${src.title} (copy)`.slice(0, ITINERARY_LIMITS.title),
                customerName: src.customerName,
                customerEmail: src.customerEmail,
                customerPhone: src.customerPhone,
                userId: src.userId,
                inquiryId: src.inquiryId,
                basedOnTrip: src.basedOnTrip,
                startDate: src.startDate,
                travellers: src.travellers,
                intro: src.intro,
                days: src.days as Prisma.InputJsonValue,
                included: src.included as Prisma.InputJsonValue,
                excluded: src.excluded as Prisma.InputJsonValue,
                priceTotal: src.priceTotal,
                priceNote: src.priceNote,
                validUntil: src.validUntil,
                createdById: admin.id,
                updatedById: admin.id,
              },
              select: { id: true, reference: true },
            });
            return ok(copy, 201);
          } catch (e) {
            if ((e as { code?: string }).code === "P2002" && attempt < 4) continue;
            throw e;
          }
        }
        return serverError("Couldn't duplicate the itinerary");
      } catch (e) {
        console.error("[admin/itineraries/:id/duplicate]", e);
        return serverError(publicErrorMessage(e, "Couldn't duplicate the itinerary"));
      }
    }
  );
}
