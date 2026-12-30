/**
 * Limits on bookings while checkout is the demo (no money taken).
 *
 * A demo booking confirms with nothing paid, so without limits anyone could
 * take every seat and have confirmation mail sent to any address. While the
 * demo runs, a booking needs a signed-in account (an inbox proven by a code),
 * and each account gets a small number of bookings a day.
 *
 * Counts come from the database, so they hold across every server. The
 * per-network limit is in memory and only slows a burst.
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import { DEMO_PAYMENT_PREFIX } from "@/lib/razorpay";

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

export function demoLimits() {
  return {
    bookingsPerDay: num(process.env.DEMO_BOOKINGS_PER_DAY, 5),
    travellersPerDay: num(process.env.DEMO_TRAVELLERS_PER_DAY, 20),
    openReservations: num(process.env.DEMO_OPEN_RESERVATIONS, 2),
    perNetworkPerHour: num(process.env.DEMO_BOOKINGS_PER_NETWORK_HOUR, 10),
  };
}

export type DemoCounts = {
  bookingsToday: number;
  travellersToday: number;
  openReservations: number;
};

export type DemoProblem = { message: string; status: number; code: string };

/** Pure: the reason this booking can't go ahead, or null. */
export function demoLimitProblem(counts: DemoCounts, travellers: number, limits = demoLimits()): DemoProblem | null {
  if (counts.openReservations >= limits.openReservations) {
    return {
      message: "You already have unpaid bookings waiting. Pay for one or cancel it in Your trips, then book again.",
      status: 409,
      code: "TOO_MANY_OPEN",
    };
  }
  if (counts.bookingsToday >= limits.bookingsPerDay || counts.travellersToday + travellers > limits.travellersPerDay) {
    return {
      message: "You've made a lot of bookings today. Please try again tomorrow, or message us and we'll book it for you.",
      status: 429,
      code: "DAILY_LIMIT",
    };
  }
  return null;
}

/** Reads this account's counts for the last 24 hours. */
export async function demoCountsFor(prisma: PrismaClient, userId: string, now = new Date()): Promise<DemoCounts> {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const [today, open] = await Promise.all([
    prisma.booking.aggregate({
      where: { userId, createdAt: { gte: since } },
      _count: { _all: true },
      _sum: { travellers: true },
    }),
    prisma.booking.count({
      where: { userId, status: { in: ["PENDING", "PAYMENT_INITIATED"] }, expiresAt: null },
    }),
  ]);
  return {
    bookingsToday: today._count._all,
    travellersToday: today._sum.travellers ?? 0,
    openReservations: open,
  };
}

/**
 * Bookings confirmed by the demo checkout moved no money, so they earn no Scout points.
 * Spread into a booking `where`. Sample bookings and bookings the team paid by hand still count.
 */
export const PAID_FOR_REAL: Prisma.BookingWhereInput = {
  NOT: { payments: { some: { gatewayPaymentId: { startsWith: DEMO_PAYMENT_PREFIX } } } },
};
