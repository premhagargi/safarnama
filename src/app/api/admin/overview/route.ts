/**
 * GET /api/admin/overview
 *
 * Executive high-level metrics dashboard for Admins & Super Admins.
 * Returns:
 *   - Financial summary (Gross revenue, confirmed bookings, pending holds)
 *   - Lead velocity (total explorer leads, new leads today, new leads this week)
 *   - Package seat load factor (total seats, seats booked, % capacity)
 *   - Top performing Scouts leaderboard
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalSubmissions,
      todaySubmissions,
      weekSubmissions,
      bookingsByStatus,
      confirmedRevenueAgg,
      packages,
      topScouts,
      pendingRewardsCount,
      refundsAgg,
    ] = await Promise.all([
      // Total leads
      prisma.explorerSubmission.count(),
      prisma.explorerSubmission.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.explorerSubmission.count({ where: { createdAt: { gte: sevenDaysAgo } } }),

      // Bookings breakdown
      prisma.booking.groupBy({
        by: ["status"],
        _count: { id: true },
      }),

      // Total confirmed revenue
      prisma.booking.aggregate({
        where: { status: "CONFIRMED" },
        _sum: { totalAmount: true },
      }),

      // Package inventory load factor
      prisma.package.findMany({
        where: { isActive: true },
        select: {
          slug: true,
          name: true,
          seatsTotal: true,
          seatsAvailable: true,
          seatsOnHold: true,
          priceFrom: true,
        },
      }),

      // Top 5 Scouts by conversions
      prisma.scout.findMany({
        select: {
          id: true,
          cohort: true,
          totalReferrals: true,
          totalConverted: true,
          user: { select: { name: true, email: true } },
          referralLink: { select: { code: true } },
        },
        orderBy: { totalConverted: "desc" },
        take: 5,
      }),

      // Pending rewards that need admin attention
      prisma.scoutReward.count({ where: { status: "PENDING" } }),

      // Disbursed refunds aggregation
      prisma.refund.aggregate({
        where: { status: "PROCESSED" },
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    // Calculate inventory metrics
    const totalInventorySeats = packages.reduce((acc, p) => acc + p.seatsTotal, 0);
    const availableInventorySeats = packages.reduce((acc, p) => acc + p.seatsAvailable, 0);
    const seatsSold = totalInventorySeats - availableInventorySeats;
    const capacityFilledPercent =
      totalInventorySeats > 0 ? Math.round((seatsSold / totalInventorySeats) * 100) : 0;

    const bookingStatusMap: Record<string, number> = {};
    for (const item of bookingsByStatus) {
      bookingStatusMap[item.status] = item._count.id;
    }

    return ok({
      overviewGeneratedAt: now.toISOString(),
      financials: {
        grossRevenueInr: Number(confirmedRevenueAgg._sum.totalAmount ?? 0),
        currency: "INR",
        bookings: {
          confirmed: bookingStatusMap["CONFIRMED"] ?? 0,
          pending: bookingStatusMap["PENDING"] ?? 0,
          paymentInitiated: bookingStatusMap["PAYMENT_INITIATED"] ?? 0,
          cancelled: bookingStatusMap["CANCELLED"] ?? 0,
          total: Object.values(bookingStatusMap).reduce((a, b) => a + b, 0),
        },
        refunds: {
          totalRefundedInr: Number(refundsAgg._sum.amount ?? 0),
          count: refundsAgg._count.id,
        },
      },
      leads: {
        total: totalSubmissions,
        joinedToday: todaySubmissions,
        joinedLast7Days: weekSubmissions,
      },
      capacity: {
        totalSeats: totalInventorySeats,
        seatsAvailable: availableInventorySeats,
        seatsOccupied: seatsSold,
        capacityFilledPercent,
        packagesBreakdown: packages.map((p) => ({
          slug: p.slug,
          name: p.name,
          seatsTotal: p.seatsTotal,
          seatsAvailable: p.seatsAvailable,
          seatsSold: p.seatsTotal - p.seatsAvailable,
          seatsOnHold: p.seatsOnHold,
          percentFilled:
            p.seatsTotal > 0
              ? Math.round(((p.seatsTotal - p.seatsAvailable) / p.seatsTotal) * 100)
              : 0,
        })),
      },
      scoutsLeaderboard: topScouts.map((s, idx) => ({
        rank: idx + 1,
        scoutId: s.id,
        name: s.user.name ?? "Unnamed Scout",
        email: s.user.email,
        referralCode: s.referralLink?.code ?? null,
        cohort: s.cohort,
        clicks: s.totalReferrals,
        conversions: s.totalConverted,
      })),
      adminActionItems: {
        pendingRewardsToDisburse: pendingRewardsCount,
      },
    });
  } catch (e) {
    console.error("[admin/overview]", e);
    return serverError();
  }
}
