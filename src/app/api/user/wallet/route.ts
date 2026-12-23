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
    const conditions: any[] = [{ userId: user.id }];
    if (user.phone) conditions.push({ leadPhone: user.phone });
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
    let explorerSubmission = null;
    if (user.phone) {
      explorerSubmission = await prisma.explorerSubmission.findFirst({
        where: { normalizedPhone: user.phone },
      });
    }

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
        title: "Welcome credit",
        description: "For opening your account",
        amount: 5000,
        type: "CREDIT",
        status: "AVAILABLE",
      },
    ];

    bookings.forEach((b) => {
      ledger.push({
        id: `trip-cred-${b.id}`,
        date: b.createdAt.toISOString(),
        title: `Trip credit, ${b.package?.name.split(" · ")[0] || b.bookingNumber}`,
        description: `For booking ${b.bookingNumber}`,
        amount: 5000,
        type: "CREDIT",
        status: "AVAILABLE",
      });
    });

    // Curated vouchers and user-specific coupons
    const systemCoupons = [
      {
        code: "BATCH001",
        title: "₹5,000 off a group tour",
        description: "For your first tour with us.",
        discountType: "FLAT",
        discountValue: 5000,
        minOrderValue: 40000,
        expiresAt: "2026-12-31T23:59:59.000Z",
        isRedeemed: false,
      },
      {
        code: "SLOWTRAVEL2026",
        title: "₹3,500 off Spiti, Jaisalmer or Varanasi",
        description: "For bookings to these three places.",
        discountType: "FLAT",
        discountValue: 3500,
        minOrderValue: 30000,
        expiresAt: "2026-11-30T23:59:59.000Z",
        isRedeemed: false,
      },
      {
        code: "CLUBPATRON",
        title: "10% off when you travel with someone",
        description: "For bookings with two or more people.",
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
