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
import { requireAdmin } from "@/lib/admin/guard";
import { computeServiceHealth } from "@/lib/admin/service-health";
import { releaseLapsedHolds } from "@/lib/seat-ledger";
import { ok, serverError } from "@/lib/api";
import { packageLabel } from "@/lib/departure-label";
import { releaseStaleDemoReservations } from "@/lib/refund-ledger";

export const dynamic = "force-dynamic";

let cachedOverview: { data: any; expiresAt: number } | null = null;

export function invalidateServerOverviewCache() {
  cachedOverview = null;
}

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const sp = req.nextUrl.searchParams;
    const forceFresh = sp.has("fresh") || sp.get("refresh") === "1";

    if (!forceFresh && cachedOverview && Date.now() < cachedOverview.expiresAt) {
      return ok(cachedOverview.data);
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    await releaseLapsedHolds(prisma);
    // A demo refund cut short (slow database, timeout) would otherwise sit in
    // "with the bank" and the Refunds badge for ever; nothing moved, so free it.
    await releaseStaleDemoReservations(prisma);
    const now = new Date();
    const service = await computeServiceHealth(prisma, now);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalSubmissions,
      todaySubmissions,
      weekSubmissions,
      bookingsByStatus,
      packages,
      topScouts,
      rewardsByStatus,
      refundsAgg,
      inquiriesByKind,
      totalScoutsCount,
      recentBookings,
      recentInquiries,
    ] = await Promise.all([
      // Total leads
      prisma.explorerSubmission.count(),
      prisma.explorerSubmission.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.explorerSubmission.count({ where: { createdAt: { gte: sevenDaysAgo } } }),

      // Combined bookings breakdown & revenue
      prisma.booking.groupBy({
        by: ["status"],
        _count: { id: true },
        _sum: { totalAmount: true },
      }),

      // Package inventory load factor
      prisma.package.findMany({
        where: { isActive: true },
        select: {
          id: true,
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

      // Rewards by status (both PENDING and PAID)
      prisma.scoutReward.groupBy({
        by: ["status"],
        _count: { id: true },
      }),

      // Disbursed refunds aggregation
      prisma.refund.aggregate({
        where: { status: "PROCESSED" },
        _sum: { amount: true },
        _count: { id: true },
      }),

      // Inquiries breakdown by kind
      prisma.inquiry.groupBy({
        by: ["kind"],
        _count: { id: true },
      }),

      // Total scouts count
      prisma.scout.count(),

      // Recent 5 bookings
      prisma.booking.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          bookingNumber: true,
          leadName: true,
          travellers: true,
          totalAmount: true,
          status: true,
          createdAt: true,
          package: {
            select: {
              slug: true,
              name: true,
            },
          },
        },
      }),

      // Recent 5 inquiries
      prisma.inquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          kind: true,
          name: true,
          phone: true,
          email: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    // Calculate inventory metrics
    const totalInventorySeats = packages.reduce((acc, p) => acc + p.seatsTotal, 0);
    // Count sold and held seats from the bookings themselves. The package
    // counters can drift (old test runs, manual edits), and a drifted counter
    // must never show the team a negative number.
    const activeIds = packages.map((p) => p.id);
    const seatSums = activeIds.length
      ? await prisma.booking.groupBy({
          by: ["status"],
          where: {
            packageId: { in: activeIds },
            status: { in: ["CONFIRMED", "COMPLETED", "REFUND_PENDING", "PENDING", "PAYMENT_INITIATED"] },
          },
          _sum: { travellers: true },
        })
      : [];
    const sumFor = (statuses: string[]) =>
      seatSums
        .filter((r) => statuses.includes(r.status))
        .reduce((acc, r) => acc + (r._sum.travellers ?? 0), 0);
    const seatsSold = Math.min(sumFor(["CONFIRMED", "COMPLETED", "REFUND_PENDING"]), totalInventorySeats);
    const seatsOnHoldTotal = sumFor(["PENDING", "PAYMENT_INITIATED"]);
    const availableInventorySeats = Math.max(0, totalInventorySeats - seatsSold - seatsOnHoldTotal);
    const capacityFilledPercent =
      totalInventorySeats > 0 ? Math.round((seatsSold / totalInventorySeats) * 100) : 0;

    const bookingStatusMap: Record<string, number> = {};
    let confirmedRevenue = 0;
    for (const item of bookingsByStatus) {
      bookingStatusMap[item.status] = item._count.id;
      if (item.status === "CONFIRMED") {
        confirmedRevenue = Number(item._sum.totalAmount ?? 0);
      }
    }

    const inquiryKindMap: Record<string, number> = {};
    let totalInquiriesCount = 0;
    for (const item of inquiriesByKind) {
      inquiryKindMap[item.kind] = item._count.id;
      totalInquiriesCount += item._count.id;
    }

    let pendingRewardsCount = 0;
    let totalPaidRewardsCount = 0;
    for (const r of rewardsByStatus) {
      if (r.status === "PENDING") pendingRewardsCount = r._count.id;
      if (r.status === "PAID") totalPaidRewardsCount = r._count.id;
    }

    const activeReferralsSum = topScouts.reduce((acc, s) => acc + (s.totalReferrals || 0), 0);

    const payload = {
      overviewGeneratedAt: now.toISOString(),
      service,
      financials: {
        grossRevenueInr: confirmedRevenue,
        currency: "INR",
        bookings: {
          confirmed: bookingStatusMap["CONFIRMED"] ?? 0,
          pending: bookingStatusMap["PENDING"] ?? 0,
          paymentInitiated: bookingStatusMap["PAYMENT_INITIATED"] ?? 0,
          cancelled: bookingStatusMap["CANCELLED"] ?? 0,
          completed: bookingStatusMap["COMPLETED"] ?? 0,
          refundPending: bookingStatusMap["REFUND_PENDING"] ?? 0,
          refunded: bookingStatusMap["REFUNDED"] ?? 0,
          expired: bookingStatusMap["EXPIRED"] ?? 0,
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
      inquiries: {
        lead: inquiryKindMap["LEAD"] ?? 0,
        trip: inquiryKindMap["TRIP"] ?? 0,
        support: 0,
        partner: inquiryKindMap["PARTNER"] ?? 0,
        scout: inquiryKindMap["SCOUT"] ?? 0,
        other: 0,
        total: totalInquiriesCount,
      },
      capacity: {
        totalSeats: totalInventorySeats,
        seatsAvailable: availableInventorySeats,
        seatsOccupied: seatsSold,
        seatsHeld: seatsOnHoldTotal,
        capacityFilledPercent,
        loadFactorPct: capacityFilledPercent,
        packagesBreakdown: packages.map((p) => ({
          slug: p.slug,
          name: p.name,
          seatsTotal: p.seatsTotal,
          seatsAvailable: p.seatsAvailable,
          seatsSold: Math.max(0, p.seatsTotal - p.seatsAvailable),
          seatsOnHold: Math.max(0, p.seatsOnHold),
          percentFilled:
            p.seatsTotal > 0
              ? Math.max(0, Math.round(((p.seatsTotal - p.seatsAvailable) / p.seatsTotal) * 100))
              : 0,
        })),
      },
      scouts: {
        total: totalScoutsCount,
        activeReferrals: activeReferralsSum,
        paidRewardsCount: totalPaidRewardsCount,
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
      recent: {
        bookings: recentBookings.map((b) => ({
          id: b.id,
          bookingNumber: b.bookingNumber,
          guestName: b.leadName,
          circuitSlug: b.package?.slug ?? "—",
          packageName: packageLabel(b.package),
          pax: b.travellers,
          totalAmountInr: Number(b.totalAmount),
          status: b.status,
          createdAt: b.createdAt.toISOString(),
        })),
        inquiries: recentInquiries.map((inq) => ({
          id: inq.id,
          kind: inq.kind,
          name: inq.name,
          phone: inq.phone ?? "—",
          email: inq.email,
          status: inq.status,
          createdAt: inq.createdAt.toISOString(),
        })),
      },
    };

    // Cache for 20 seconds
    cachedOverview = {
      data: payload,
      expiresAt: Date.now() + 20_000,
    };

    return ok(payload);
  } catch (e) {
    console.error("[admin/overview]", e);
    return serverError();
  }
}
