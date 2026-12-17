/** GET /api/admin/reviews   Reviews (paginated; status, trip, q), counts per status, and what was rejected by star. */
import { NextRequest } from "next/server";
import type { Prisma, ReviewStatus } from "@prisma/client";
import { ok, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { allTrips } from "@/data/queries";
import { isDemoBooking } from "@/lib/reviews/eligibility";

export const dynamic = "force-dynamic";

const STATUSES: readonly ReviewStatus[] = ["PENDING", "APPROVED", "REJECTED"];

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const status = pickEnum(sp.get("status"), STATUSES);
    const trip = sp.get("trip")?.slice(0, 100);
    const q = sp.get("q")?.trim().slice(0, 100);
    const where: Prisma.ReviewWhereInput = {
      ...(status ? { status } : {}),
      ...(trip ? { tripSlug: trip } : {}),
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: "insensitive" } },
              { bookingNumber: { contains: q, mode: "insensitive" } },
              { body: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [total, rows, grouped, live] = await Promise.all([
      prisma.review.count({ where }),
      prisma.review.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip, take: limit }),
      prisma.review.groupBy({ by: ["status", "rating"], _count: { _all: true } }),
      prisma.review.aggregate({ where: { status: "APPROVED", publishConsent: true }, _avg: { rating: true }, _count: { _all: true } }),
    ]);
    const bookings = await prisma.booking.findMany({
      where: { id: { in: rows.map((r) => r.bookingId) } },
      select: { id: true, bookingNumber: true, leadName: true, payments: { select: { status: true, gatewayOrderId: true } } },
    });
    const bookingBy = new Map(bookings.map((b) => [b.id, b]));
    const tripNames = new Map(allTrips().map((t) => [t.slug, t.name]));
    const sumOf = (s: ReviewStatus, star?: number) =>
      grouped.filter((g) => g.status === s && (star === undefined || g.rating === star)).reduce((n, g) => n + g._count._all, 0);
    return ok({
      reviews: rows.map((r) => {
        const b = bookingBy.get(r.bookingId);
        return {
          id: r.id,
          bookingNumber: r.bookingNumber,
          guest: b?.leadName ?? r.displayName,
          tripSlug: r.tripSlug,
          tripName: tripNames.get(r.tripSlug) ?? r.tripSlug,
          departureStart: r.departureStart,
          rating: r.rating,
          body: r.body,
          displayName: r.displayName,
          publishConsent: r.publishConsent,
          demo: b ? isDemoBooking(b) : false,
          status: r.status,
          rejectReason: r.rejectReason,
          reply: r.reply,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        };
      }),
      counts: { PENDING: sumOf("PENDING"), APPROVED: sumOf("APPROVED"), REJECTED: sumOf("REJECTED") },
      rejectedByStar: [1, 2, 3, 4, 5].map((s) => sumOf("REJECTED", s)),
      published: { average: live._avg.rating, count: live._count._all },
      trips: allTrips().map((t) => ({ slug: t.slug, name: t.name })),
      ...pageMeta(total, page, limit),
    });
  } catch (e) {
    console.error("[admin/reviews GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load reviews"));
  }
}
