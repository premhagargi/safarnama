/**
 * Sample bookings on one account, for previewing the trips list and invoices.
 * Used by the CRM's Settings page and by scripts/seed-invoice-demo.ts.
 *
 * Five bookings, OXD-BK-DEMO-0001 to 0005: two travelled, one confirmed, one
 * with only a deposit paid, one cancelled and refunded. Safe to add twice.
 * Seat counts are left alone, and their invoices use a separate DEMO series
 * (see lib/invoice/issue.ts), so no real invoice number is used.
 *
 * Relative imports only, so the script can load this without path aliases.
 */
import type { BookingStatus, PaymentStatus, PrismaClient } from "@prisma/client";
import { TRIPS } from "../data/trips";

export const SAMPLE_PREFIX = "OXD-BK-DEMO-";
/** Sample passports and visas (lib/sample-documents.ts) have their own card, so these leave them alone. */
const NOT_DOCS = { NOT: { bookingNumber: { startsWith: `${SAMPLE_PREFIX}PV` } } };

const DAY = 86_400_000;
const at = (iso: string, offsetDays: number) => new Date(new Date(`${iso}T10:30:00+05:30`).getTime() + offsetDays * DAY);

export interface SampleLine {
  bookingNumber: string;
  trip: string | null;
  status: string;
  paid: number;
  total: number;
  result: "added" | "already there" | "no departure to use";
}

export async function countSampleBookings(prisma: PrismaClient) {
  const rows = await prisma.booking.findMany({
    where: { bookingNumber: { startsWith: SAMPLE_PREFIX }, ...NOT_DOCS },
    select: { leadEmail: true },
  });
  return { count: rows.length, email: rows[0]?.leadEmail ?? null };
}

export async function removeSampleBookings(prisma: PrismaClient) {
  const bookings = await prisma.booking.findMany({ where: { bookingNumber: { startsWith: SAMPLE_PREFIX }, ...NOT_DOCS }, select: { id: true } });
  const ids = bookings.map((b) => b.id);
  // The invoice tables may not exist yet before the database update.
  const invoices = await prisma.invoice.deleteMany({ where: { bookingNumber: { startsWith: SAMPLE_PREFIX } } }).catch(() => ({ count: 0 }));
  await prisma.invoiceCounter.deleteMany({ where: { series: { contains: ":DEMO:" } } }).catch(() => undefined);
  await prisma.review.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.reviewRequest.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  const docs = await prisma.travellerDocument.findMany({ where: { bookingId: { in: ids } }, select: { id: true } }).catch(() => []);
  await prisma.documentFile.deleteMany({ where: { documentId: { in: docs.map((d) => d.id) } } }).catch(() => undefined);
  await prisma.travellerDocument.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.documentRequest.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.refund.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.inquiry.deleteMany({ where: { kind: "TRIP", subject: { startsWith: SAMPLE_PREFIX }, NOT: { subject: { startsWith: `${SAMPLE_PREFIX}PV` } } } });
  const done = await prisma.booking.deleteMany({ where: { id: { in: ids } } });
  return { bookings: done.count, invoices: invoices.count };
}

interface Plan {
  n: string;
  when: "past" | "future";
  pick: number;
  travellers: number;
  room: "twin" | "single";
  status: BookingStatus;
  method: string;
  share: number;
  refunded?: boolean;
}

const PLANS: Plan[] = [
  { n: "0001", when: "past", pick: 0, travellers: 1, room: "twin", status: "COMPLETED", method: "upi", share: 1 },
  { n: "0002", when: "past", pick: 1, travellers: 2, room: "twin", status: "COMPLETED", method: "card", share: 1 },
  { n: "0003", when: "future", pick: 0, travellers: 2, room: "twin", status: "CONFIRMED", method: "netbanking", share: 1 },
  { n: "0004", when: "future", pick: 1, travellers: 1, room: "single", status: "CONFIRMED", method: "upi", share: 0.25 },
  { n: "0005", when: "future", pick: 2, travellers: 1, room: "twin", status: "REFUNDED", method: "card", share: 1, refunded: true },
];

export async function addSampleBookings(prisma: PrismaClient, email: string, name: string | null): Promise<SampleLine[]> {
  const lines: SampleLine[] = [];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  // One departure per trip, so the samples cover different trips.
  const choices = (when: "past" | "future") => {
    const seen = new Set<string>();
    const out: { slug: string; start: string }[] = [];
    for (const trip of TRIPS) {
      for (const dep of trip.departures) {
        const ok = when === "past" ? dep.end < today : dep.start > today;
        const o = dep.origins[0];
        if (!ok || !o || seen.has(trip.slug)) continue;
        seen.add(trip.slug);
        out.push({ slug: `${trip.slug}--${dep.id}--${o.city}`, start: dep.start });
      }
    }
    return out;
  };
  const past = choices("past");
  const future = choices("future");

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({ data: { email, name } });
  }
  const leadName = name || user.name || email.split("@")[0];

  for (const plan of PLANS) {
    const bookingNumber = `${SAMPLE_PREFIX}${plan.n}`;
    if (await prisma.booking.findUnique({ where: { bookingNumber } })) {
      lines.push({ bookingNumber, trip: null, status: plan.status, paid: 0, total: 0, result: "already there" });
      continue;
    }
    const choice = (plan.when === "past" ? past : future)[plan.pick];
    const pkg = choice ? await prisma.package.findUnique({ where: { slug: choice.slug } }) : null;
    if (!choice || !pkg) {
      lines.push({ bookingNumber, trip: null, status: plan.status, paid: 0, total: 0, result: "no departure to use" });
      continue;
    }

    const total = Number(pkg.priceFrom) * plan.travellers;
    const paid = Math.round(total * plan.share);
    // Never dated in the future: an upcoming trip was booked some days ago.
    const planned = at(choice.start, plan.when === "past" ? -45 : -20);
    const latest = Date.now() - (12 - Number(plan.n)) * DAY;
    const bookedAt = new Date(Math.min(planned.getTime(), latest));
    const paidAt = new Date(bookedAt.getTime() + 4 * 60_000);
    const cancelledAt = plan.refunded ? new Date(Math.min(bookedAt.getTime() + 6 * DAY, Date.now() - DAY)) : null;

    await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.create({
        data: {
          bookingNumber,
          userId: user!.id,
          packageId: pkg.id,
          travellers: plan.travellers,
          leadName,
          leadEmail: email,
          leadPhone: user!.phone ?? "",
          status: plan.status,
          totalAmount: total,
          confirmedAt: paidAt,
          cancelledAt,
          createdAt: bookedAt,
        },
      });
      await tx.inquiry.create({
        data: {
          kind: "TRIP",
          status: "NEW",
          name: leadName,
          email,
          phone: user!.phone ?? null,
          subject: bookingNumber,
          createdAt: bookedAt,
          payload: {
            packageSlug: pkg.slug,
            packageName: pkg.name,
            travellers: plan.travellers,
            manifest: Array.from({ length: plan.travellers }, (_, i) => ({
              fullName: i === 0 ? leadName : `Travel companion ${i}`,
              isLead: i === 0,
            })),
            roomPreference: plan.room,
            paymentChoice: plan.share < 1 ? "deposit" : "full",
            payableAmount: paid,
            sample: true,
          },
        },
      });
      const payment = await tx.payment.create({
        data: {
          bookingId: booking.id,
          amount: paid,
          status: (plan.refunded ? "REFUNDED" : "CAPTURED") as PaymentStatus,
          paymentMethod: plan.method,
          gatewayPaymentId: `pay_DEMO${plan.n}`,
          createdAt: paidAt,
          refundedAt: plan.refunded ? cancelledAt : null,
        },
      });
      if (plan.refunded) {
        await tx.refund.create({
          data: {
            refundNumber: `OXD-RF-DEMO-${plan.n}`,
            paymentId: payment.id,
            bookingId: booking.id,
            amount: paid,
            status: "PROCESSED",
            arn: `DEMOARN${plan.n}`,
            initiatedBy: "SAMPLE",
            createdAt: cancelledAt!,
            processedAt: new Date(cancelledAt!.getTime() + 3 * DAY),
          },
        });
      }
    });
    lines.push({ bookingNumber, trip: pkg.name, status: plan.status, paid, total, result: "added" });
  }
  return lines;
}
