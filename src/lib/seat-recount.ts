/**
 * Seat recount: puts each package's seat counters back in line with its bookings.
 *
 * The counters only move through the seat ledger, but old test runs and manual
 * edits left some live packages off (negative holds, seats that never came back).
 * The bookings themselves are the truth:
 *
 *   on hold   = travellers in bookings awaiting payment
 *   available = seats total − sold offline − travellers in every seat-holding booking
 *
 * "Sold offline" is the gap the trip data starts a departure with
 * (origin.seatsTotal − origin.seatsAvailable). A package the trip data doesn't
 * know is only pulled back inside 0…(total − held by bookings), so the recount
 * never hands out seats it can't account for.
 *
 * Sample bookings (OXD-BK-DEMO-) never took seats, so they are left out.
 */
import type { PrismaClient, Prisma } from "@prisma/client";
import { allTrips } from "@/data/queries";
import { SEAT_HOLDING_STATUSES, PAYMENT_HOLD_STATUSES } from "./booking-status";
import { SAMPLE_PREFIX } from "./sample-bookings";

type Db = PrismaClient | Prisma.TransactionClient;

export type SeatCounts = { available: number; onHold: number };

export type SeatRecountLine = {
  slug: string;
  name: string;
  /** Departure city from the slug (trip--date--city), when it has one. */
  city: string | null;
  seatsTotal: number;
  now: SeatCounts;
  should: SeatCounts;
};

export type PackageSeats = {
  seatsTotal: number;
  seatsAvailable: number;
  seatsOnHold: number;
  /** Seats sold outside the site, from the trip data; null when the trip data doesn't know the package. */
  offlineSold: number | null;
  /** Travellers in bookings that hold seats (awaiting payment, confirmed, refund pending). */
  taken: number;
  /** Of those, travellers in bookings still awaiting payment. */
  awaiting: number;
};

/** What the counters should read. Pure, so the rule can be tested on its own. */
export function expectedSeats(p: PackageSeats): SeatCounts {
  const total = Math.max(0, p.seatsTotal);
  const onHold = Math.max(0, p.awaiting);
  const ceiling = Math.max(0, total - p.taken);
  if (p.offlineSold === null) {
    return { available: Math.min(Math.max(0, p.seatsAvailable), ceiling), onHold };
  }
  const offline = Math.min(Math.max(0, p.offlineSold), total);
  return { available: Math.max(0, total - offline - p.taken), onHold };
}

let offlineCache: Map<string, number> | null = null;
/** Package slug → seats sold offline, from the static trip data. */
function offlineSoldBySlug(): Map<string, number> {
  if (offlineCache) return offlineCache;
  const map = new Map<string, number>();
  for (const t of allTrips()) {
    for (const dep of t.departures) {
      for (const o of dep.origins) {
        map.set(`${t.slug}--${dep.id}--${o.city}`, Math.max(0, o.seatsTotal - o.seatsAvailable));
      }
    }
  }
  offlineCache = map;
  return map;
}

/** Every package whose counters disagree with its bookings, worst first. */
export async function findSeatDrift(db: Db): Promise<SeatRecountLine[]> {
  const [packages, sums] = await Promise.all([
    db.package.findMany({
      select: { id: true, slug: true, name: true, seatsTotal: true, seatsAvailable: true, seatsOnHold: true },
    }),
    db.booking.groupBy({
      by: ["packageId", "status"],
      where: {
        status: { in: [...SEAT_HOLDING_STATUSES] },
        NOT: { bookingNumber: { startsWith: SAMPLE_PREFIX } },
      },
      _sum: { travellers: true },
    }),
  ]);

  const taken = new Map<string, number>();
  const awaiting = new Map<string, number>();
  for (const row of sums) {
    const n = row._sum.travellers ?? 0;
    taken.set(row.packageId, (taken.get(row.packageId) ?? 0) + n);
    if ((PAYMENT_HOLD_STATUSES as readonly string[]).includes(row.status)) {
      awaiting.set(row.packageId, (awaiting.get(row.packageId) ?? 0) + n);
    }
  }

  const offline = offlineSoldBySlug();
  const lines: (SeatRecountLine & { id: string; gap: number })[] = [];
  for (const p of packages) {
    const should = expectedSeats({
      seatsTotal: p.seatsTotal,
      seatsAvailable: p.seatsAvailable,
      seatsOnHold: p.seatsOnHold,
      offlineSold: offline.get(p.slug) ?? null,
      taken: taken.get(p.id) ?? 0,
      awaiting: awaiting.get(p.id) ?? 0,
    });
    if (should.available === p.seatsAvailable && should.onHold === p.seatsOnHold) continue;
    lines.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      city: p.slug.split("--")[2] ?? null,
      seatsTotal: p.seatsTotal,
      now: { available: p.seatsAvailable, onHold: p.seatsOnHold },
      should,
      gap: Math.abs(should.available - p.seatsAvailable) + Math.abs(should.onHold - p.seatsOnHold),
    });
  }
  lines.sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name));
  return lines.map((l) => ({ slug: l.slug, name: l.name, city: l.city, seatsTotal: l.seatsTotal, now: l.now, should: l.should }));
}

/**
 * Writes the expected counts. Each package is only updated if its counters still
 * read what the check saw, so a booking made mid-recount is never overwritten;
 * such a package is reported as skipped and fixes on the next press.
 */
export async function fixSeatDrift(prisma: PrismaClient): Promise<{ fixed: SeatRecountLine[]; skipped: number }> {
  return prisma.$transaction(
    async (tx) => {
      const lines = await findSeatDrift(tx);
      const fixed: SeatRecountLine[] = [];
      let skipped = 0;
      for (const l of lines) {
        const res = await tx.package.updateMany({
          where: { slug: l.slug, seatsAvailable: l.now.available, seatsOnHold: l.now.onHold },
          data: { seatsAvailable: l.should.available, seatsOnHold: l.should.onHold },
        });
        if (res.count === 1) fixed.push(l);
        else skipped++;
      }
      return { fixed, skipped };
    },
    { timeout: 30_000, maxWait: 10_000 }
  );
}
