/**
 * GET /api/admin/scouts
 *
 * All Scout profiles. Requires ADMIN or SUPER_ADMIN.
 * Query params: page, limit, cohort, q (search name/email)
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, parsePagination } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { PAID_FOR_REAL } from "@/lib/demo-booking-limits";
import { computePoints, type PointedBooking } from "@/lib/scout-points";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const sp = req.nextUrl.searchParams;
    // Bad or missing numbers fall back to defaults instead of turning into NaN.
    const { page, limit } = parsePagination(sp, { limit: 50, maxLimit: 100 });
    const cohort = sp.get("cohort") ?? undefined;
    const q = sp.get("q")?.trim();

    const where = {
      ...(cohort ? { cohort } : {}),
      ...(q
        ? {
            user: {
              OR: [
                { name: { contains: q, mode: "insensitive" as const } },
                { email: { contains: q, mode: "insensitive" as const } },
              ],
            },
          }
        : {}),
    };

    const [total, scouts] = await Promise.all([
      prisma.scout.count({ where }),
      prisma.scout.findMany({
        where,
        select: {
          id: true,
          cohort: true,
          onboardedAt: true,
          totalReferrals: true,
          totalConverted: true,
          createdAt: true,
          user: { select: { name: true, email: true, phone: true } },
          referralLink: { select: { code: true, clicks: true } },
          onboarding: { select: { submittedAt: true } },
          rewards: {
            select: { status: true, data: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    // Points + confirmed-booking counts are derived from real bookings
    // (same scheme as the Scout leaderboard), never an edited total.
    const codes = scouts.map((s) => s.referralLink?.code).filter((c): c is string => !!c);
    const bookings = codes.length
      ? await prisma.booking.findMany({
          where: { referralCode: { in: codes }, status: { in: ["CONFIRMED", "COMPLETED"] }, ...PAID_FOR_REAL },
          select: { referralCode: true, status: true, travellers: true, package: { select: { type: true } } },
        })
      : [];

    const bookingsByCode = new Map<string, PointedBooking[]>();
    const countByCode = new Map<string, number>();
    for (const b of bookings) {
      if (!b.referralCode) continue;
      const list = bookingsByCode.get(b.referralCode) ?? [];
      list.push({ status: b.status, travellers: b.travellers, packageType: b.package.type });
      bookingsByCode.set(b.referralCode, list);
      countByCode.set(b.referralCode, (countByCode.get(b.referralCode) ?? 0) + 1);
    }

    const items = scouts.map((s) => {
      const code = s.referralLink?.code ?? "";
      const pts = computePoints(bookingsByCode.get(code) ?? []);
      const totalEarningsInr = s.rewards
        .filter((r) => r.status === "PAID")
        .reduce((sum, r) => {
          const amount = (r.data as { amount?: unknown })?.amount;
          return sum + (typeof amount === "number" ? amount : Number(amount) || 0);
        }, 0);

      return {
        id: s.id,
        name: s.user.name ?? "—",
        email: s.user.email,
        phone: s.user.phone ?? "—",
        referralCode: code || "—",
        cohort: s.cohort ?? "—",
        pointsBalance: pts.total,
        bookingsCount: countByCode.get(code) ?? 0,
        totalEarningsInr,
        createdAt: s.createdAt.toISOString(),
      };
    });

    return ok({ total, page, limit, pages: Math.ceil(total / limit), scouts: items });
  } catch (e) {
    console.error("[admin/scouts]", e);
    return serverError();
  }
}
