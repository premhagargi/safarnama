/**
 * One group per departure.
 *
 * A tour's departure is sold from several cities, and each city has its own
 * seat row (Package). But the group that travels is one group, as the trip page
 * says ("10–16 travellers"). So every city of a departure shares one pool: the
 * largest seat count any of its cities lists, which is the group's upper size.
 * Vacations are a private party per booking and have no shared pool.
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import { allTrips } from "@/data/queries";

type Db = PrismaClient | Prisma.TransactionClient;

/** "trip--dep--city" -> "trip--dep--" */
export function departurePrefix(slug: string): string | null {
  const parts = slug.split("--");
  return parts.length === 3 ? `${parts[0]}--${parts[1]}--` : null;
}

/** The group size a tour departure is sold for, or null when it has no shared pool. */
export function poolCapFor(slug: string): number | null {
  const [tripSlug, depId] = slug.split("--");
  const trip = allTrips().find((t) => t.slug === tripSlug);
  if (!trip || trip.type !== "tour") return null;
  const dep = trip.departures.find((d) => d.id === depId);
  if (!dep || dep.origins.length < 2) return null;
  return Math.max(...dep.origins.map((o) => o.seatsTotal));
}

/** Seats taken (held or booked) across every city of the departure. */
export async function poolTaken(db: Db, prefix: string): Promise<number> {
  const rows = await db.package.findMany({
    where: { slug: { startsWith: prefix } },
    select: { seatsTotal: true, seatsAvailable: true },
  });
  return rows.reduce((sum, r) => sum + Math.max(0, r.seatsTotal - r.seatsAvailable), 0);
}

/**
 * Inside the booking transaction: lock every city row of the departure, then say
 * whether `travellers` more fit the group. Two cities booking at once queue on the lock.
 */
export async function poolFits(tx: Prisma.TransactionClient, slug: string, travellers: number): Promise<boolean> {
  const cap = poolCapFor(slug);
  const prefix = departurePrefix(slug);
  if (cap === null || !prefix) return true;
  await tx.$queryRaw`SELECT id FROM "Package" WHERE slug LIKE ${prefix + "%"} ORDER BY id FOR UPDATE`;
  return (await poolTaken(tx, prefix)) + travellers <= cap;
}

/** Seats a guest can still book from one city: its own seats, but never more than the group has left. */
export function seatsLeftFor(citySeats: number, slug: string, takenByPrefix: Map<string, number>): number {
  const cap = poolCapFor(slug);
  const prefix = departurePrefix(slug);
  if (cap === null || !prefix) return Math.max(0, citySeats);
  return Math.max(0, Math.min(citySeats, cap - (takenByPrefix.get(prefix) ?? 0)));
}

/** Taken seats per departure, for a list of package rows. */
export function takenByDeparture(rows: { slug: string; seatsTotal: number; seatsAvailable: number }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) {
    const prefix = departurePrefix(r.slug);
    if (!prefix) continue;
    out.set(prefix, (out.get(prefix) ?? 0) + Math.max(0, r.seatsTotal - r.seatsAvailable));
  }
  return out;
}
