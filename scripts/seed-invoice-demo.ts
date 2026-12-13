/**
 * Sample bookings for one account, to preview invoices and the trips list.
 *
 *   Add:     npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seed-invoice-demo.ts --email you@example.com --name "Your Name"
 *   Remove:  npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seed-invoice-demo.ts --remove
 *
 * What it adds (safe to run twice, it skips what is already there):
 *   OXD-BK-DEMO-0001  travelled, paid in full by UPI
 *   OXD-BK-DEMO-0002  travelled, two travellers, paid by card
 *   OXD-BK-DEMO-0003  confirmed, two travellers, paid by net banking
 *   OXD-BK-DEMO-0004  confirmed, 25% deposit paid, balance due
 *   OXD-BK-DEMO-0005  cancelled and refunded in full
 *
 * Seat counts are left alone. Invoices for these bookings are numbered in their
 * own DEMO series when the account opens them, so no real invoice number is
 * used. The bookings do show in the CRM, so remove them when you're done.
 */
import { PrismaClient, type PaymentStatus, type BookingStatus } from "@prisma/client";
import { TRIPS } from "../src/data/trips";

const PREFIX = "OXD-BK-DEMO-";
const prisma = new PrismaClient();

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : null;
}

const DAY = 86_400_000;
const at = (iso: string, offsetDays: number) => new Date(new Date(`${iso}T10:30:00+05:30`).getTime() + offsetDays * DAY);

async function remove() {
  const bookings = await prisma.booking.findMany({ where: { bookingNumber: { startsWith: PREFIX } }, select: { id: true } });
  const ids = bookings.map((b) => b.id);
  const invoices = await prisma.invoice.deleteMany({ where: { bookingNumber: { startsWith: PREFIX } } }).catch(() => ({ count: 0 }));
  await prisma.invoiceCounter.deleteMany({ where: { series: { contains: ":DEMO:" } } }).catch(() => undefined);
  await prisma.refund.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.inquiry.deleteMany({ where: { kind: "TRIP", subject: { startsWith: PREFIX } } });
  const done = await prisma.booking.deleteMany({ where: { id: { in: ids } } });
  console.log(`Removed ${done.count} sample bookings and ${invoices.count} sample invoices.`);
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

async function add(email: string, name: string | null) {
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
    console.log(`Created an account for ${email}.`);
  }
  const leadName = name || user.name || email.split("@")[0];

  for (const plan of PLANS) {
    const bookingNumber = `${PREFIX}${plan.n}`;
    if (await prisma.booking.findUnique({ where: { bookingNumber } })) {
      console.log(`${bookingNumber} is already there, skipped.`);
      continue;
    }
    const choice = (plan.when === "past" ? past : future)[plan.pick];
    const pkg = choice ? await prisma.package.findUnique({ where: { slug: choice.slug } }) : null;
    if (!choice || !pkg) {
      console.log(`${bookingNumber}: no ${plan.when} departure in the database to use, skipped.`);
      continue;
    }

    const total = Number(pkg.priceFrom) * plan.travellers;
    const paid = Math.round(total * plan.share);
    const bookedAt = at(choice.start, plan.when === "past" ? -45 : -20);
    const paidAt = new Date(bookedAt.getTime() + 4 * 60_000);
    const cancelledAt = plan.refunded ? new Date(bookedAt.getTime() + 6 * DAY) : null;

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
    console.log(`${bookingNumber}: ${pkg.name}, ${plan.status.toLowerCase()}, paid ₹${paid.toLocaleString("en-IN")} of ₹${total.toLocaleString("en-IN")}.`);
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL first.");
  if (process.argv.includes("--remove")) return remove();
  const email = arg("email")?.trim().toLowerCase();
  if (!email || !email.includes("@")) throw new Error('Pass --email you@example.com');
  await add(email, arg("name")?.trim() || null);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
