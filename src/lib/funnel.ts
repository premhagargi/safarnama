/**
 * How many guests reach each step from a trip page to a paid booking.
 * Trip page views and checkout opens are counted here, per day and trip, with no
 * cookie or id, so no consent is needed and nothing identifies anyone. Bookings
 * and payments are read from their own tables when the report is made.
 * Counting never breaks a page: errors are swallowed.
 */
import type { PrismaClient } from "@prisma/client";
import { allTrips } from "@/data/queries";

export const COUNTED_STEPS = ["view", "checkout"] as const;
export type CountedStep = (typeof COUNTED_STEPS)[number];

export const indiaDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const isTrip = (slug: string) => allTrips().some((t) => t.slug === slug);

export async function countStep(prisma: PrismaClient, tripSlug: string, step: CountedStep, day = indiaDay()): Promise<void> {
  try {
    await prisma.$executeRaw`
      INSERT INTO "FunnelDay" ("day", "tripSlug", "step", "count") VALUES (${day}, ${tripSlug}, ${step}, 1)
      ON CONFLICT ("day", "tripSlug", "step") DO UPDATE SET "count" = "FunnelDay"."count" + 1`;
  } catch {
    // Before docs/db/2026-12-30-add-funnel.sql runs, or a brief database hiccup: skip this one.
  }
}

export type FunnelRow = { tripSlug: string; tripName: string; views: number; checkouts: number; booked: number; paid: number; demoPaid: number };

/** The last `days` days, India time, per trip, busiest first. ready is false before the table exists. */
export async function funnelReport(prisma: PrismaClient, days: number): Promise<{ ready: boolean; from: string; rows: FunnelRow[] }> {
  const fromDate = new Date(Date.now() - (days - 1) * 86_400_000);
  const from = indiaDay(fromDate);
  const since = new Date(`${from}T00:00:00+05:30`);
  const rows = new Map<string, FunnelRow>();
  const nameOf = new Map(allTrips().map((t) => [t.slug, t.name]));
  const row = (slug: string) => {
    let r = rows.get(slug);
    if (!r) rows.set(slug, (r = { tripSlug: slug, tripName: nameOf.get(slug) ?? slug, views: 0, checkouts: 0, booked: 0, paid: 0, demoPaid: 0 }));
    return r;
  };

  let ready = true;
  try {
    const counts = await prisma.funnelDay.groupBy({ by: ["tripSlug", "step"], where: { day: { gte: from } }, _sum: { count: true } });
    for (const c of counts) {
      if (c.step === "view") row(c.tripSlug).views += c._sum.count ?? 0;
      if (c.step === "checkout") row(c.tripSlug).checkouts += c._sum.count ?? 0;
    }
  } catch {
    ready = false;
  }

  const bookings = await prisma.booking.findMany({
    where: { createdAt: { gte: since } },
    select: { status: true, confirmedAt: true, package: { select: { slug: true } }, payments: { select: { gatewayPaymentId: true, status: true } } },
  });
  for (const b of bookings) {
    const r = row(b.package.slug.split("--")[0]);
    r.booked += 1;
    if (b.confirmedAt) {
      const demo = b.payments.length > 0 && b.payments.every((p) => (p.gatewayPaymentId ?? "").startsWith("pay_demo_") || !p.gatewayPaymentId);
      if (demo) r.demoPaid += 1;
      else r.paid += 1;
    }
  }
  return { ready, from, rows: [...rows.values()].sort((a, b) => b.views + b.booked * 50 - (a.views + a.booked * 50)) };
}
