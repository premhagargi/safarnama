/**
 * News about trips a guest saved or began to book. Only for guests who agreed
 * to exactly that, once a week at most, and only when something is true and
 * new: the price dropped, few seats are left on their date, a date opened from
 * their city, or they stopped halfway through booking.
 *
 * What we remember is one small row a trip. It goes when they switch this off,
 * take the trip off their saved list, book it, or after 60 days.
 */
import type { PrismaClient } from "@prisma/client";
import { indiaDay } from "@/lib/attribution";
import { catalogue } from "@/data/catalogue";
import type { CatalogueTrip } from "@/data/catalogue-types";
import { ORIGINS } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { dateSpan } from "@/lib/leave";
import { liveSiteUrl } from "@/lib/reviews/link";
import { shortDay } from "@/lib/trip-stage";
import { placeOf } from "./events";
import { FORGET_AFTER_DAYS, isNight, LOOKED_EVERY_DAYS, LOW_SEATS, REAL_DROP } from "./rules";
import { noTable, notify } from "./send";
import * as words from "./words";

const DAY_MS = 86_400_000;
/** Left checkout this long ago: a night to think, and not so long that they've forgotten. */
const NUDGE_FROM = 20 * 3_600_000;
const NUDGE_UNTIL = 4 * DAY_MS;
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const cityName = (slug: string) => ORIGINS.find((o) => o.slug === slug)?.name ?? slug;
export const isCity = (c: unknown): c is OriginCity => ORIGINS.some((o) => o.slug === c);
export const tripFor = (slug: string): CatalogueTrip | undefined => catalogue().trips.find((t) => t.slug === slug);

export interface OpenDate {
  id: string;
  start: string;
  end: string;
  price: number;
  seats: number;
}

/** Dates still on sale from a city, with the price and seats a guest would see right now. */
export async function openDates(prisma: PrismaClient, trip: CatalogueTrip, city: string, today = indiaDay()): Promise<OpenDate[]> {
  const live = new Map(
    (await prisma.package.findMany({ where: { slug: { startsWith: `${trip.slug}--` } }, select: { slug: true, priceFrom: true, seatsAvailable: true, isActive: true } })).map((p) => [p.slug, p])
  );
  return trip.departures
    .filter((d) => d.start > today)
    .sort((a, b) => a.start.localeCompare(b.start))
    .flatMap((d) => {
      const row = trip.transit === null ? d.origins[0] : d.origins.find((o) => o.city === city);
      if (!row || row.status === "full" || row.status === "closed") return [];
      const now = live.get(`${trip.slug}--${d.id}--${row.city}`);
      if (now && !now.isActive) return [];
      // Seats someone is paying for right now are already out of this number.
      const seats = now ? now.seatsAvailable : row.seatsAvailable;
      return seats > 0 ? [{ id: d.id, start: d.start, end: d.end, price: now ? Number(now.priceFrom) : row.pricePerPerson, seats }] : [];
    });
}

/** Remembers a trip, if they agreed to it. Looking again starts from today's price and dates. */
export async function remember(prisma: PrismaClient, userId: string, look: { trip: CatalogueTrip; city: OriginCity; leftCheckout?: string | null }): Promise<boolean> {
  const { trip, city, leftCheckout } = look;
  const choices = await prisma.pushChoices.findUnique({ where: { userId }, select: { looked: true } });
  if (!choices?.looked) return false;
  const open = await openDates(prisma, trip, city);
  if (open.length === 0) return false;
  const seen = {
    city,
    priceSeen: Math.min(...open.map((d) => d.price)),
    datesSeen: open.map((d) => d.id),
    lookedAt: new Date(),
    ...(leftCheckout ? { departureId: leftCheckout, leftCheckoutAt: new Date() } : {}),
  };
  await prisma.lookedTrip.upsert({ where: { userId_tripSlug: { userId, tripSlug: trip.slug } }, create: { userId, tripSlug: trip.slug, ...seen }, update: seen });
  return true;
}

interface Looked {
  tripSlug: string;
  city: string;
  priceSeen: number;
  datesSeen: string[];
  departureId: string | null;
  leftCheckoutAt: Date | null;
}
type News = { why: "checkout" | "seats" | "price" | "date"; date: OpenDate; less?: number };

/** The one thing worth saying about a trip today, or null. Pure, so each rule is tested on its own. */
export function newsOf(l: Looked, open: OpenDate[], now: Date): News | null {
  const picked = open.find((d) => d.id === l.departureId);
  const left = l.leftCheckoutAt ? now.getTime() - l.leftCheckoutAt.getTime() : -1;
  if (picked && left >= NUDGE_FROM && left <= NUDGE_UNTIL) return { why: "checkout", date: picked };
  if (picked && picked.seats <= LOW_SEATS) return { why: "seats", date: picked };
  // Only dates they saw count as a drop. A new, cheaper date is its own news.
  const cheapest = open.filter((d) => l.datesSeen.includes(d.id)).sort((a, b) => a.price - b.price)[0];
  if (cheapest && l.priceSeen - cheapest.price >= REAL_DROP) return { why: "price", date: cheapest, less: l.priceSeen - cheapest.price };
  const fresh = open.find((d) => !l.datesSeen.includes(d.id));
  if (fresh) return { why: "date", date: fresh };
  // The last date left, and it's filling up.
  if (open.length === 1 && open[0].seats <= LOW_SEATS) return { why: "seats", date: open[0] };
  return null;
}

const RANK: Record<News["why"], number> = { checkout: 0, seats: 1, price: 2, date: 3 };

function photoOf(trip: CatalogueTrip): string | undefined {
  const p = trip.photos[0];
  if (!p) return undefined;
  if (p.src.startsWith("https://")) return p.src;
  const width = p.widths.filter((w) => w <= 1080).at(-1);
  return `${liveSiteUrl()}${width ? p.src.replace(/\.\w+$/, `-${width}.webp`) : p.src}`;
}

export async function runLooked(prisma: PrismaClient, now = new Date()) {
  const run = { sent: 0, forgotten: 0 };
  try {
    run.forgotten = (await prisma.lookedTrip.deleteMany({ where: { lookedAt: { lt: new Date(now.getTime() - FORGET_AFTER_DAYS * DAY_MS) } } })).count;
    if (isNight(now)) return run;
    const today = indiaDay(now);
    const weekAgo = new Date(now.getTime() - LOOKED_EVERY_DAYS * DAY_MS);
    const guests = await prisma.user.findMany({
      where: { pushChoices: { looked: true }, pushDevices: { some: {} }, lookedTrips: { some: { muted: false } }, pushMessages: { none: { kind: "looked", createdAt: { gt: weekAgo } } } },
      select: {
        id: true,
        lookedTrips: { where: { muted: false } },
        bookings: { where: { status: { in: ["PENDING", "PAYMENT_INITIATED", "CONFIRMED"] } }, select: { package: { select: { slug: true } } } },
      },
    });
    for (const g of guests) {
      const booked = new Set(g.bookings.map((b) => b.package.slug.split("--")[0]));
      const found: { l: (typeof g.lookedTrips)[number]; trip: CatalogueTrip; news: News }[] = [];
      for (const l of g.lookedTrips) {
        const trip = tripFor(l.tripSlug);
        const open = trip && !booked.has(l.tripSlug) ? await openDates(prisma, trip, l.city, today) : [];
        if (!trip || open.length === 0) {
          // Booked, or every date has gone. Nothing left to tell them.
          await prisma.lookedTrip.deleteMany({ where: { userId: g.id, tripSlug: l.tripSlug } });
          run.forgotten++;
          continue;
        }
        const news = newsOf(l, open, now);
        if (news) found.push({ l, trip, news });
      }
      found.sort((a, b) => RANK[a.news.why] - RANK[b.news.why]);
      for (const { l, trip, news } of found) {
        const { date, why } = news;
        const facts = { place: placeOf(trip.name), dates: dateSpan(date.start, date.end), price: inr(date.price), city: cityName(l.city) };
        const line =
          why === "checkout"
            ? words.leftCheckout(facts)
            : why === "seats"
              ? words.seatsLow({ ...facts, destination: trip.destination, seats: date.seats, day: shortDay(date.start, true) })
              : why === "price"
                ? words.priceDropped({ ...facts, less: inr(news.less ?? 0) })
                : words.newDate(facts);
        const did = await notify(
          prisma,
          {
            key: `looked:${why}:${g.id}:${trip.slug}:${why === "price" ? date.price : why === "checkout" ? "once" : date.id}`,
            kind: "looked",
            userId: g.id,
            words: line,
            path: why === "checkout" ? `/checkout/${trip.slug}?dep=${date.id}` : `/trip/${trip.slug}`,
            atNight: "drop",
            image: photoOf(trip),
          },
          now
        );
        // They've had this news already. Try the next trip.
        if (did === "already") continue;
        if (did === "sent") {
          run.sent++;
          const open = await openDates(prisma, trip, l.city, today);
          await prisma.lookedTrip.updateMany({ where: { userId: g.id, tripSlug: trip.slug }, data: { datesSeen: open.map((d) => d.id), ...(why === "price" ? { priceSeen: date.price } : {}) } });
        }
        break;
      }
    }
    return run;
  } catch (e) {
    if (noTable(e)) return { ...run, reason: "Notification tables not added yet." };
    throw e;
  }
}
