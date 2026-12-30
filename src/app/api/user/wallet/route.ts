/**
 * GET /api/user/wallet
 *
 * Returns Journey Credit balance, membership status, active promo coupons, and ledger history.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const user = await prisma.user.findUnique({
      where: { id: auth.sub },
      include: {
        userCoupons: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!user) return unauthorized("User not found");

    // 1. Fetch user bookings to evaluate loyalty credits & completed trips
    // Bookings belong to the account, or to its email (proven by the sign-in code). Never to its phone:
    // a phone on an account is typed in, not checked, so matching on it would show a stranger's trips.
    const conditions: any[] = [{ userId: user.id }];
    if (user.email) conditions.push({ leadEmail: user.email.toLowerCase() });

    const bookings = await prisma.booking.findMany({
      where: {
        OR: conditions,
        status: { in: ["CONFIRMED", "COMPLETED"] },
      },
      select: {
        id: true,
        bookingNumber: true,
        createdAt: true,
        totalAmount: true,
        package: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // 2. Check for Founding Explorer submission or club pass
    // By account or proven email, for the same reason as above.
    const explorerSubmission = await prisma.explorerSubmission.findFirst({
      where: { OR: [{ userId: user.id }, { email: { equals: user.email, mode: "insensitive" } }] },
    });

    // Determine tier & credits
    const isPatron = bookings.length >= 3;
    const isMember = bookings.length >= 1;
    let tier = "Explorer";
    let memberNumber = `OXD-EX-${user.id.slice(-6).toUpperCase()}`;
    let creditBalance = 5000; // Base Welcome Credit for all registered expedition members
    let statusLabel = "Explorer Account";

    if (isPatron) {
      tier = "Founding Patron";
      memberNumber = `OXD-P-${user.id.slice(-4).toUpperCase()}`;
      creditBalance = bookings.length * 5000;
      statusLabel = "Active Founding Patron";
    } else if (isMember) {
      tier = "Member";
      memberNumber = `OXD-M-${user.id.slice(-4).toUpperCase()}`;
      creditBalance = bookings.length * 5000;
      statusLabel = "Active Member";
    } else if (explorerSubmission) {
      tier = "Founding Explorer";
      memberNumber = explorerSubmission.passSerial || `OXD-FC-${user.id.slice(-4).toUpperCase()}`;
      creditBalance = 5000;
      statusLabel = "Founding Cohort Batch Nº 001";
    }

    // Build ledger history
    const ledger = [
      {
        id: "wel-cred-001",
        date: user.createdAt.toISOString(),
        title: "Inaugural Journey Welcome Credit",
        description: "Credited upon joining One X Destiny cohort",
        amount: 5000,
        type: "CREDIT",
        status: "AVAILABLE",
      },
    ];

    bookings.forEach((b) => {
      ledger.push({
        id: `trip-cred-${b.id}`,
        date: b.createdAt.toISOString(),
        title: `Journey Completion Reward · ${b.package?.name || b.bookingNumber}`,
        description: `Expedition loyalty privilege added to balance (${b.bookingNumber})`,
        amount: 5000,
        type: "CREDIT",
        status: "AVAILABLE",
      });
    });

    // Curated vouchers and user-specific coupons
    const systemCoupons = [
      {
        code: "BATCH001",
        title: "Founding Explorer Journey Credit",
        description: "₹5,000 off a hosted small-group tour.",
        discountType: "FLAT",
        discountValue: 5000,
        minOrderValue: 40000,
        expiresAt: "2026-12-31T23:59:59.000Z",
        isRedeemed: false,
      },
      {
        code: "SLOWTRAVEL2026",
        title: "Curated Circuit Privilege",
        description: "₹3,500 journey reduction on Spiti, Jaisalmer, or Varanasi bookings.",
        discountType: "FLAT",
        discountValue: 3500,
        minOrderValue: 30000,
        expiresAt: "2026-11-30T23:59:59.000Z",
        isRedeemed: false,
      },
      {
        code: "CLUBPATRON",
        title: "Twin-Share Companion Waiver",
        description: "10% privilege on multi-traveller bookings.",
        discountType: "PERCENT",
        discountValue: 10,
        minOrderValue: 50000,
        expiresAt: "2026-12-31T23:59:59.000Z",
        isRedeemed: false,
      },
    ];

    const userCoupons = user.userCoupons.map((c) => ({
      code: c.code,
      title: c.title,
      description: c.description,
      discountType: c.discountType,
      discountValue: Number(c.discountValue),
      minOrderValue: c.minOrderValue ? Number(c.minOrderValue) : null,
      expiresAt: c.expiresAt?.toISOString() ?? null,
      isRedeemed: c.isRedeemed,
    }));

    return ok({
      creditBalance,
      currency: "INR",
      tier,
      memberNumber,
      statusLabel,
      completedTrips: bookings.length,
      ledger,
      coupons: [...userCoupons, ...systemCoupons],
    });
  } catch (e) {
    console.error("[user/wallet:GET]", e);
    return serverError();
  }
}
