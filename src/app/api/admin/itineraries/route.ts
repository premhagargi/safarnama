/**
 * GET  /api/admin/itineraries   List itineraries (paginated; status, q).
 * POST /api/admin/itineraries   Create a draft, blank or from a trip, optionally
 *                               for an enquiry. Idempotency-Key required.
 */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ok, err, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { allTrips } from "@/data/queries";
import { ITINERARY_LIMITS, blankDay, daysFromTrip } from "@/lib/itinerary/days";
import { generateItineraryReference, generateShareToken, toListItem } from "@/lib/itinerary/server";
import { ITINERARY_STATUSES } from "@/lib/itinerary/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const status = pickEnum(sp.get("status"), ITINERARY_STATUSES);
    const q = sp.get("q")?.trim().slice(0, 100);
    const where: Prisma.ItineraryWhereInput = {
      // No status = everything but the archive, like the newsletters list.
      ...(status ? { status } : { status: { not: "ARCHIVED" } }),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { reference: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { customerEmail: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [total, rows, grouped] = await Promise.all([
      prisma.itinerary.count({ where }),
      prisma.itinerary.findMany({ where, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], skip, take: limit }),
      prisma.itinerary.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    const counts = Object.fromEntries(ITINERARY_STATUSES.map((s) => [s, grouped.find((g) => g.status === s)?._count._all ?? 0]));
    return ok({ itineraries: rows.map(toListItem), counts, ...pageMeta(total, page, limit) });
  } catch (e) {
    console.error("[admin/itineraries GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load itineraries"));
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return err("Send a JSON body", 400);

  return withIdempotency(
    { prisma, scope: "admin.itinerary.create", key: readIdempotencyKey(req.headers), userId: admin.id, body, required: true },
    async () => {
      try {
        const tripSlug = typeof body.fromTrip === "string" && body.fromTrip ? body.fromTrip : null;
        const trip = tripSlug ? allTrips().find((t) => t.slug === tripSlug) : null;
        if (tripSlug && !trip) return err("That trip isn't on the site", 400, "UNKNOWN_TRIP");

        // An enquiry fills in who it's for; anything typed in the form wins.
        let guest = { name: "", email: "", phone: "", userId: null as string | null };
        const inquiryId = typeof body.inquiryId === "string" && body.inquiryId ? body.inquiryId : null;
        if (inquiryId) {
          const inq = await prisma.inquiry.findUnique({ where: { id: inquiryId }, select: { name: true, email: true, phone: true } });
          if (!inq) return err("That enquiry isn't here any more", 404, "UNKNOWN_INQUIRY");
          guest = { name: inq.name, email: inq.email ?? "", phone: inq.phone ?? "", userId: null };
        }
        const pick = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
        const name = pick(body.customerName, ITINERARY_LIMITS.name) ?? guest.name;
        const email = (pick(body.customerEmail, 254) ?? guest.email).toLowerCase();
        if (email) {
          const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } });
          guest.userId = user?.id ?? null;
        }

        const start = trip ? daysFromTrip(trip) : { days: [blankDay(1)], included: [], excluded: [] };
        const title =
          pick(body.title, ITINERARY_LIMITS.title) ?? (trip ? `${trip.name}${name ? ` for ${name.split(/\s+/)[0]}` : ""}` : "Untitled itinerary");

        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            const row = await prisma.itinerary.create({
              data: {
                reference: generateItineraryReference(),
                shareToken: generateShareToken(),
                title,
                customerName: name,
                customerEmail: email,
                customerPhone: guest.phone.slice(0, ITINERARY_LIMITS.phone),
                userId: guest.userId,
                inquiryId,
                basedOnTrip: trip?.slug ?? null,
                days: start.days as unknown as Prisma.InputJsonValue,
                included: start.included,
                excluded: start.excluded,
                createdById: admin.id,
                updatedById: admin.id,
              },
              select: { id: true, reference: true },
            });
            return ok(row, 201);
          } catch (e) {
            if ((e as { code?: string }).code === "P2002" && attempt < 4) continue;
            throw e;
          }
        }
        return serverError("Couldn't create the itinerary");
      } catch (e) {
        console.error("[admin/itineraries POST]", e);
        return serverError(publicErrorMessage(e, "Couldn't create the itinerary"));
      }
    }
  );
}
