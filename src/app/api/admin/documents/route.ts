/**
 * GET /api/admin/documents   Upcoming confirmed trips that need documents, and
 * how far each one has got. `filter`: all, missing or check.
 */
import { NextRequest } from "next/server";
import { pageMeta, parsePagination, publicErrorMessage, requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { piiReady } from "@/lib/pii";
import { canCollect, docBookingSelect, tripOf } from "@/lib/documents/service";
import { visaRuleOf } from "@/lib/visas/service";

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

    const [bookings, requests, docs, visas] = await Promise.all([
      prisma.booking.findMany({ where: { status: "CONFIRMED" }, select: docBookingSelect }),
      prisma.documentRequest.findMany(),
      prisma.travellerDocument.findMany({ where: { purgedAt: null }, select: { bookingId: true, status: true } }),
      // Until the visa tables are in this database, visas read as not tracked.
      prisma.travellerVisa.findMany({ where: { purgedAt: null }, select: { bookingId: true, travellerIndex: true, status: true } }).catch(() => null),
    ]);
    const asked = new Map(requests.map((r) => [r.bookingId, r]));

    // Departure dates live in the catalogue, so this is filtered and sorted here.
    const all = bookings
      .filter((b) => canCollect(b) && (tripOf(b).passportOnly || asked.has(b.id)))
      .map((b) => {
        const mine = docs.filter((d) => d.bookingId === b.id);
        const trip = tripOf(b);
        // Visas: what the guest still has to send, and what's with the team now.
        const rule = visaRuleOf(b);
        const route = rule?.route ?? "NONE";
        let visaFromGuest = 0;
        let visaForTeam = 0;
        if (route !== "NONE" && visas) {
          for (let i = 0; i < b.travellers; i++) {
            const st = visas.find((v) => v.bookingId === b.id && v.travellerIndex === i)?.status ?? "NOT_STARTED";
            if (st === "NOT_STARTED" || st === "REJECTED") visaFromGuest++;
            else if (st === "SUBMITTED" || (route === "TEAM" && st === "APPLIED")) visaForTeam++;
          }
        }
        return {
          visaRoute: route,
          visaTracked: route === "NONE" || visas !== null,
          visaFromGuest,
          visaForTeam,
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

    // "Missing" is anything the guest still owes; "To check" is anything with the team.
    const owesUs = (r: (typeof all)[number]) => r.received < r.travellers || r.visaFromGuest > 0;
    const withTeam = (r: (typeof all)[number]) => r.toCheck > 0 || r.visaForTeam > 0;
    const counts = { all: all.length, missing: all.filter(owesUs).length, check: all.filter(withTeam).length };
    const rows = all
      .filter((r) => (filter === "missing" ? owesUs(r) : filter === "check" ? withTeam(r) : true))
      .filter((r) => !q || [r.guest, r.bookingNumber, r.trip].some((v) => v.toLowerCase().includes(q)));

    return ok({ rows: rows.slice(skip, skip + limit), counts, keyReady: piiReady(), ...pageMeta(rows.length, page, limit) });
  } catch (e) {
    console.error("[admin/documents:GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load the documents list"));
  }
}
