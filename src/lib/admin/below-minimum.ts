/**
 * A departure city that didn't reach its minimum, handled as the cancellation
 * policy promises: "we either move you onto another city's transport at our cost
 * or refund you in full."
 *
 *  - Move: every booking from one city goes to another city of the same date. The
 *    guest keeps what they paid (any difference is ours), and the seats move with them.
 *  - Cancel: every booking from the city ends. Unpaid ones release their seats; paid
 *    ones are refunded in full, payment by payment, through the usual refund path.
 *    A payment that came in outside the gateway can't be sent back online, so it is
 *    listed for the team to pay back by hand.
 *
 * Neither sends the guests anything: the team tells them.
 */
import type { PrismaClient } from "@prisma/client";
import { allTrips } from "@/data/queries";
import { originName } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { departureLabel } from "@/lib/departure-label";
import { issueRefund } from "@/lib/issue-refund";
import { releaseBooking } from "@/lib/seat-ledger";

const HOLDING = ["PENDING", "PAYMENT_INITIATED", "CONFIRMED", "REFUND_PENDING"] as const;
const AWAITING = new Set(["PENDING", "PAYMENT_INITIATED"]);
const PAID = ["CAPTURED", "PARTIAL_REFUND"] as const;

export class ActionRefused extends Error {
  constructor(message: string, readonly status = 409) {
    super(message);
  }
}

export type CityRow = { city: string; cityName: string; minimum: number; bookings: number; travellers: number; paidBookings: number };

/** The date's cities, with what each holds now. */
export async function citiesOf(prisma: PrismaClient, departureId: string): Promise<CityRow[]> {
  const [tripSlug, depId] = departureId.split("--");
  const dep = allTrips().find((t) => t.slug === tripSlug)?.departures.find((d) => d.id === depId);
  if (!dep) return [];
  const bookings = await prisma.booking.findMany({
    where: { status: { in: [...HOLDING] }, package: { slug: { startsWith: `${departureId}--` } } },
    select: { travellers: true, package: { select: { slug: true } }, payments: { where: { status: { in: [...PAID] } }, select: { id: true } } },
  });
  return dep.origins.map((o) => {
    const mine = bookings.filter((b) => b.package.slug === `${departureId}--${o.city}`);
    return {
      city: o.city,
      cityName: originName(o.city as OriginCity),
      minimum: o.minSeats,
      bookings: mine.length,
      travellers: mine.reduce((s, b) => s + b.travellers, 0),
      paidBookings: mine.filter((b) => b.payments.length > 0).length,
    };
  });
}

/** The Package row for one city of a date, made from the trip data if nobody has booked it yet. */
async function packageFor(prisma: PrismaClient, slug: string) {
  const found = await prisma.package.findUnique({ where: { slug } });
  if (found) return found;
  const [tripSlug, depId, city] = slug.split("--");
  const trip = allTrips().find((t) => t.slug === tripSlug);
  const o = trip?.departures.find((d) => d.id === depId)?.origins.find((x) => x.city === city);
  if (!trip || !o) return null;
  return prisma.package.upsert({
    where: { slug },
    update: {},
    create: {
      slug,
      name: departureLabel(slug) ?? `${trip.name} · ${depId}`,
      type: trip.type === "tour" ? "TOUR" : "VACATION",
      destination: trip.destination,
      durationDays: trip.days,
      durationNights: trip.nights,
      priceFrom: o.pricePerPerson,
      seatsTotal: o.seatsTotal,
      seatsAvailable: o.seatsAvailable,
      shortDesc: trip.subline,
      provisional: trip.provisional,
      isActive: true,
    },
  });
}

/** Moves every booking from one city of a date to another, seats and all. All or nothing. */
export async function moveCity(prisma: PrismaClient, departureId: string, from: string, to: string): Promise<{ moved: number; travellers: number }> {
  if (from === to) throw new ActionRefused("Pick a different city to move to.", 400);
  const fromPkg = await prisma.package.findUnique({ where: { slug: `${departureId}--${from}` } });
  const toPkg = await packageFor(prisma, `${departureId}--${to}`);
  if (!toPkg) throw new ActionRefused("That city doesn't run on this date.", 400);
  if (!fromPkg) return { moved: 0, travellers: 0 };

  return prisma.$transaction(
    async (tx) => {
      // Both packages locked in a fixed order, so two moves can't deadlock.
      for (const id of [fromPkg.id, toPkg.id].sort()) await tx.$queryRaw`SELECT id FROM "Package" WHERE id = ${id} FOR UPDATE`;
      const bookings = await tx.booking.findMany({
        where: { packageId: fromPkg.id, status: { in: [...HOLDING] } },
        select: { id: true, bookingNumber: true, travellers: true, status: true },
      });
      const travellers = bookings.reduce((s, b) => s + b.travellers, 0);
      const waiting = bookings.filter((b) => AWAITING.has(b.status)).reduce((s, b) => s + b.travellers, 0);
      if (!bookings.length) return { moved: 0, travellers: 0 };

      const taken = await tx.package.updateMany({
        where: { id: toPkg.id, seatsAvailable: { gte: travellers } },
        data: { seatsAvailable: { decrement: travellers }, seatsOnHold: { increment: waiting } },
      });
      if (taken.count === 0) {
        const left = (await tx.package.findUniqueOrThrow({ where: { id: toPkg.id } })).seatsAvailable;
        throw new ActionRefused(`${originName(to as OriginCity)} has ${left} seats left and this needs ${travellers}. Nothing moved.`);
      }
      await tx.package.update({ where: { id: fromPkg.id }, data: { seatsAvailable: { increment: travellers }, seatsOnHold: { decrement: waiting } } });
      await tx.booking.updateMany({ where: { id: { in: bookings.map((b) => b.id) } }, data: { packageId: toPkg.id } });

      // Keep each checkout record pointing at the new city, for the lists and the trip page.
      const records = await tx.inquiry.findMany({ where: { kind: "TRIP", subject: { in: bookings.map((b) => b.bookingNumber) } }, select: { id: true, payload: true } });
      for (const r of records) {
        const p = (r.payload ?? {}) as Record<string, unknown>;
        await tx.inquiry.update({ where: { id: r.id }, data: { payload: { ...p, packageSlug: toPkg.slug, movedFrom: fromPkg.slug, movedAt: new Date().toISOString() } } });
      }
      return { moved: bookings.length, travellers };
    },
    { maxWait: 10_000, timeout: 30_000 }
  );
}

export type CancelOutcome = { cancelled: number; refunded: number; refundedAmount: number; payBackByHand: string[]; failed: string[] };

/** Ends every booking from one city of a date: unpaid ones release seats, paid ones are refunded in full. */
export async function cancelCity(prisma: PrismaClient, adminId: string, departureId: string, city: string): Promise<CancelOutcome> {
  const pkg = await prisma.package.findUnique({ where: { slug: `${departureId}--${city}` } });
  const out: CancelOutcome = { cancelled: 0, refunded: 0, refundedAmount: 0, payBackByHand: [], failed: [] };
  if (!pkg) return out;
  const bookings = await prisma.booking.findMany({
    where: { packageId: pkg.id, status: { in: [...HOLDING] } },
    select: { id: true, bookingNumber: true, payments: { where: { status: { in: [...PAID] } }, select: { id: true, amount: true, gatewayPaymentId: true }, orderBy: { createdAt: "asc" } } },
  });

  for (const b of bookings) {
    if (b.payments.length === 0) {
      await prisma.$transaction((tx) => releaseBooking(tx, b.id, "CANCELLED"));
      out.cancelled += 1;
      continue;
    }
    let first = true;
    let ok = true;
    for (const p of b.payments) {
      if (!p.gatewayPaymentId) {
        out.payBackByHand.push(b.bookingNumber);
        ok = false;
        continue;
      }
      const res = await issueRefund(prisma, adminId, {
        paymentId: p.id,
        cancelBooking: first,
        reason: "OTHER",
        customReason: "The departure didn't reach its minimum",
        policyApplied: "Below minimum: full refund, no fee",
        adminNotes: `Cancelled from Departures for ${departureId}--${city}`,
      });
      if (res.ok) {
        out.refundedAmount += Number(p.amount);
        first = false;
      } else {
        ok = false;
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        out.failed.push(`${b.bookingNumber}: ${body?.error ?? "refund refused"}`);
      }
    }
    if (first && !ok && out.payBackByHand.includes(b.bookingNumber)) {
      // Paid only outside the gateway: end the booking; the team pays the guest back and records it.
      await prisma.$transaction((tx) => releaseBooking(tx, b.id, "CANCELLED"));
    }
    if (ok) out.refunded += 1;
    const now = await prisma.booking.findUniqueOrThrow({ where: { id: b.id }, select: { status: true } });
    if (!(HOLDING as readonly string[]).includes(now.status)) out.cancelled += 1;
  }
  return out;
}
