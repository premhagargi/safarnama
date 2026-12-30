/**
 * Departures for the team: every upcoming date of every trip, with seats sold and held
 * across its cities, the group's minimum, and the traveller lists the ground team needs.
 *
 * A departure's id is "<trip slug>--<departure id>"; its cities' Package slugs start with it.
 */
import type { PrismaClient } from "@prisma/client";
import { allTrips } from "@/data/queries";
import { originName } from "@/data/origins";
import type { OriginCity } from "@/data/types";

const SEAT_HOLDING = ["PENDING", "PAYMENT_INITIATED", "CONFIRMED", "COMPLETED"] as const;
const SOLD = new Set(["CONFIRMED", "COMPLETED"]);

export type DepartureState = "full" | "running" | "below_minimum" | "open" | "past";

export type DepartureRow = {
  id: string;
  tripSlug: string;
  tripName: string;
  type: "tour" | "vacation";
  start: string;
  end: string;
  cities: string[];
  /** The group's size for a tour (shared by its cities); for a vacation, the seats across its cities. */
  capacity: number;
  minimum: number;
  sold: number;
  held: number;
  bookings: number;
  daysToGo: number;
  state: DepartureState;
};

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function departureMeta(id: string) {
  const [tripSlug, depId] = id.split("--");
  const trip = allTrips().find((t) => t.slug === tripSlug);
  const dep = trip?.departures.find((d) => d.id === depId);
  return trip && dep ? { trip, dep } : null;
}

export async function listDepartures(prisma: PrismaClient, opts: { includePast?: boolean } = {}): Promise<DepartureRow[]> {
  const now = today();
  const rows = await prisma.booking.findMany({
    where: { status: { in: [...SEAT_HOLDING] } },
    select: { travellers: true, status: true, package: { select: { slug: true } } },
  });
  const byDeparture = new Map<string, { sold: number; held: number; bookings: number }>();
  for (const b of rows) {
    const [t, d] = b.package.slug.split("--");
    if (!t || !d) continue;
    const key = `${t}--${d}`;
    const agg = byDeparture.get(key) ?? { sold: 0, held: 0, bookings: 0 };
    if (SOLD.has(b.status)) agg.sold += b.travellers;
    else agg.held += b.travellers;
    agg.bookings += 1;
    byDeparture.set(key, agg);
  }

  const out: DepartureRow[] = [];
  for (const trip of allTrips()) {
    for (const dep of trip.departures) {
      if (!opts.includePast && dep.end < now) continue;
      const id = `${trip.slug}--${dep.id}`;
      const agg = byDeparture.get(id) ?? { sold: 0, held: 0, bookings: 0 };
      const capacity =
        trip.type === "tour"
          ? Math.max(0, ...dep.origins.map((o) => o.seatsTotal))
          : dep.origins.reduce((s, o) => s + o.seatsTotal, 0);
      const minimum = Math.max(0, ...dep.origins.map((o) => o.minSeats ?? 0));
      const daysToGo = daysBetween(now, dep.start);
      const state: DepartureState =
        dep.end < now ? "past"
        : agg.sold + agg.held >= capacity ? "full"
        : trip.type === "tour" && agg.sold < minimum && daysToGo <= 21 ? "below_minimum"
        : trip.type === "tour" && agg.sold >= minimum && minimum > 0 ? "running"
        : "open";
      out.push({
        id,
        tripSlug: trip.slug,
        tripName: trip.name,
        type: trip.type,
        start: dep.start,
        end: dep.end,
        cities: dep.origins.map((o) => originName(o.city as OriginCity)),
        capacity,
        minimum,
        sold: agg.sold,
        held: agg.held,
        bookings: agg.bookings,
        daysToGo,
        state,
      });
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start) || a.tripName.localeCompare(b.tripName));
}

type ManifestTraveller = { name?: unknown; fullName?: unknown; age?: unknown; gender?: unknown };

export type ManifestLine = {
  bookingNumber: string;
  status: string;
  city: string;
  room: "twin" | "single";
  index: number;
  name: string;
  age: string;
  gender: string;
  leadName: string;
  leadPhone: string;
  leadEmail: string;
  emergencyName: string;
  emergencyPhone: string;
  /** Only the lead guest is asked at booking; everyone else is asked on the trip. */
  photos: "yes" | "no" | "ask";
  /** The lead guest confirmed travel insurance for everyone on the booking (trips abroad). */
  insured: boolean;
};

/** One line per traveller on a departure, from each booking's checkout record. */
export async function manifestFor(prisma: PrismaClient, id: string): Promise<ManifestLine[]> {
  const bookings = await prisma.booking.findMany({
    where: { status: { in: [...SEAT_HOLDING] }, package: { slug: { startsWith: `${id}--` } } },
    select: { bookingNumber: true, status: true, travellers: true, leadName: true, leadPhone: true, leadEmail: true, package: { select: { slug: true } } },
    orderBy: { createdAt: "asc" },
  });
  const records = await prisma.inquiry.findMany({
    where: { kind: "TRIP", subject: { in: bookings.map((b) => b.bookingNumber) } },
    select: { subject: true, payload: true },
  });
  const payloadOf = new Map(records.map((r) => [r.subject, (r.payload ?? {}) as Record<string, unknown>]));
  const lines: ManifestLine[] = [];
  for (const b of bookings) {
    const p = payloadOf.get(b.bookingNumber) ?? {};
    const people = Array.isArray(p.manifest) ? (p.manifest as ManifestTraveller[]) : [];
    const ec = (p.emergencyContact ?? {}) as { name?: unknown; phone?: unknown };
    const city = b.package.slug.split("--")[2] ?? "";
    for (let i = 0; i < b.travellers; i++) {
      const t = people[i] ?? {};
      const name = String(t.fullName ?? t.name ?? (i === 0 ? b.leadName : "")).trim();
      lines.push({
        bookingNumber: b.bookingNumber,
        status: b.status,
        city: city ? originName(city as OriginCity) : "",
        room: p.roomPreference === "single" ? "single" : "twin",
        index: i + 1,
        name: name || `Traveller ${i + 1} (name not given)`,
        age: t.age == null ? "" : String(t.age),
        gender: t.gender == null ? "" : String(t.gender),
        leadName: b.leadName,
        leadPhone: b.leadPhone,
        leadEmail: b.leadEmail,
        emergencyName: String(ec.name ?? ""),
        emergencyPhone: String(ec.phone ?? ""),
        photos: i === 0 ? (p.photoConsent === true ? "yes" : "no") : "ask",
        insured: typeof p.insuranceConfirmed === "string",
      });
    }
  }
  return lines;
}

export type RoomLine = { room: string; type: "Twin" | "Single" | "Twin, needs a roommate"; guests: string; bookings: string };

/** Rooms from the manifest: a twin booking's travellers share in pairs, a single booking gets a room each. */
export function roomingFrom(lines: ManifestLine[]): RoomLine[] {
  const rooms: RoomLine[] = [];
  const byBooking = new Map<string, ManifestLine[]>();
  for (const l of lines) byBooking.set(l.bookingNumber, [...(byBooking.get(l.bookingNumber) ?? []), l]);
  const unpaired: ManifestLine[] = [];
  for (const [booking, people] of byBooking) {
    if (people[0]?.room === "single") {
      for (const p of people) rooms.push({ room: "", type: "Single", guests: p.name, bookings: booking });
      continue;
    }
    for (let i = 0; i + 1 < people.length; i += 2) {
      rooms.push({ room: "", type: "Twin", guests: `${people[i].name} + ${people[i + 1].name}`, bookings: booking });
    }
    if (people.length % 2 === 1) unpaired.push(people[people.length - 1]);
  }
  // Solo travellers on twin share: paired with each other in booking order; the team checks genders before sending.
  for (let i = 0; i < unpaired.length; i += 2) {
    const a = unpaired[i];
    const b = unpaired[i + 1];
    rooms.push(
      b
        ? { room: "", type: "Twin", guests: `${a.name} + ${b.name}`, bookings: `${a.bookingNumber}, ${b.bookingNumber}` }
        : { room: "", type: "Twin, needs a roommate", guests: a.name, bookings: a.bookingNumber }
    );
  }
  return rooms.map((r, i) => ({ ...r, room: String(i + 1) }));
}

/** CSV cell, safe from spreadsheet formulas. */
export function csvCell(val: unknown): string {
  let s = val == null ? "" : String(val);
  if (/^[=+\-@\t\r]/.test(s) && !/^\+\d{6,15}$/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}
