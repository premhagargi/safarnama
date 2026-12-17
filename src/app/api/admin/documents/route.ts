/**
 * GET /api/admin/documents   Upcoming confirmed trips that need documents, and
 * how far each one has got. `filter`: all, missing or check.
 */
import { NextRequest } from "next/server";
import { pageMeta, parsePagination, publicErrorMessage, requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { piiReady } from "@/lib/pii";
import { canCollect, docBookingSelect, tripOf } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { prisma } = guard;
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);
    const q = (sp.get("q") ?? "").trim().toLowerCase();
    const filter = sp.get("filter") ?? "all";

    const [bookings, requests, docs] = await Promise.all([
      prisma.booking.findMany({ where: { status: "CONFIRMED" }, select: docBookingSelect }),
      prisma.documentRequest.findMany(),
      prisma.travellerDocument.findMany({ where: { purgedAt: null }, select: { bookingId: true, status: true } }),
    ]);
    const asked = new Map(requests.map((r) => [r.bookingId, r]));

    // Departure dates live in the catalogue, so this is filtered and sorted here.
    const all = bookings
      .filter((b) => canCollect(b) && (tripOf(b).passportOnly || asked.has(b.id)))
      .map((b) => {
        const mine = docs.filter((d) => d.bookingId === b.id);
        const trip = tripOf(b);
        return {
          bookingNumber: b.bookingNumber,
          guest: b.leadName,
          trip: trip.name,
          start: trip.dates!.start,
          travellers: b.travellers,
          received: mine.filter((d) => d.status !== "REJECTED").length,
          toCheck: mine.filter((d) => d.status === "SUBMITTED").length,
          lastSentAt: asked.get(b.id)?.lastSentAt ?? null,
        };
      })
      .sort((a, b) => a.start.localeCompare(b.start) || a.guest.localeCompare(b.guest));

    const counts = { all: all.length, missing: all.filter((r) => r.received < r.travellers).length, check: all.filter((r) => r.toCheck > 0).length };
    const rows = all
      .filter((r) => (filter === "missing" ? r.received < r.travellers : filter === "check" ? r.toCheck > 0 : true))
      .filter((r) => !q || [r.guest, r.bookingNumber, r.trip].some((v) => v.toLowerCase().includes(q)));

    return ok({ rows: rows.slice(skip, skip + limit), counts, keyReady: piiReady(), ...pageMeta(rows.length, page, limit) });
  } catch (e) {
    console.error("[admin/documents:GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load the documents list"));
  }
}
