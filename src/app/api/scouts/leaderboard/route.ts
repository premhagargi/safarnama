/**
 * GET /api/scouts/leaderboard
 *
 * The Scout board (plan §5A): the top 10, the caller's own row, and the gap
 * to the Scout just above them. Names are masked; nobody sees anyone else's
 * rewards. Points are derived from real confirmed/completed bookings.
 *
 * Auth: SCOUT (or an admin, who just gets the board).
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAdminAuthFromRequest, getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, serverError } from "@/lib/api";
import { PAID_FOR_REAL } from "@/lib/demo-booking-limits";
import { computePoints, maskName, POINTS, type PointedBooking } from "@/lib/scout-points";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req) ?? getAdminAuthFromRequest(req);
    if (!auth) return unauthorized();
    const isAdmin = auth.role === "ADMIN" || auth.role === "SUPER_ADMIN";
    if (auth.role !== "SCOUT" && !isAdmin) return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const scouts = await prisma.scout.findMany({
      select: {
        id: true,
        totalReferrals: true,
        totalConverted: true,
        user: { select: { name: true } },
        referralLink: { select: { code: true } },
      },
    });

    const codes = scouts.map((s) => s.referralLink?.code).filter((c): c is string => !!c);
    const bookings = codes.length
      ? await prisma.booking.findMany({
          where: { referralCode: { in: codes }, status: { in: ["CONFIRMED", "COMPLETED"] }, ...PAID_FOR_REAL },
          select: { referralCode: true, status: true, travellers: true, package: { select: { type: true } } },
        })
      : [];

    const byCode = new Map<string, PointedBooking[]>();
    for (const b of bookings) {
      if (!b.referralCode) continue;
      const list = byCode.get(b.referralCode) ?? [];
      list.push({ status: b.status, travellers: b.travellers, packageType: b.package.type });
      byCode.set(b.referralCode, list);
    }

    const rows = scouts
      .map((s) => {
        const pts = computePoints(byCode.get(s.referralLink?.code ?? "") ?? []);
        return {
          scoutId: s.id,
          name: maskName(s.user.name),
          points: pts.total,
          provisional: pts.provisional,
          final: pts.final,
          paidSeats: pts.paidSeats,
          travelledSeats: pts.travelledSeats,
          leads: s.totalConverted,
          clicks: s.totalReferrals,
        };
      })
      // Points first (real results), then leads, then clicks as tiebreakers.
      .sort((a, b) => b.points - a.points || b.leads - a.leads || b.clicks - a.clicks)
      .map((r, i) => ({ ...r, rank: i + 1 }));

    const meId = auth.scoutId;
    const me = meId ? rows.find((r) => r.scoutId === meId) ?? null : null;
    const above = me && me.rank > 1 ? rows[me.rank - 2] : null;

    // Never expose another Scout's id or detailed numbers.
    const top = rows.slice(0, 10).map((r) => ({
      rank: r.rank,
      name: r.name,
      points: r.points,
      you: r.scoutId === meId,
    }));

    return ok({
      season: "Season 1",
      top,
      me: me
        ? {
            rank: me.rank,
            of: rows.length,
            points: me.points,
            provisional: me.provisional,
            final: me.final,
            paidSeats: me.paidSeats,
            travelledSeats: me.travelledSeats,
            leads: me.leads,
            clicks: me.clicks,
            gapToNext: above ? Math.max(0, above.points - me.points) : 0,
            nextName: above?.name ?? null,
            passProgress: Math.min(1, me.travelledSeats / POINTS.scoutPassSeats),
            passSeatsNeeded: POINTS.scoutPassSeats,
          }
        : null,
    });
  } catch (e) {
    console.error("[scouts/leaderboard]", e);
    return serverError();
  }
}
