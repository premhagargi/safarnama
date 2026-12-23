/**
 * Once a day, at ten in the morning: documents still missing, and trips that
 * leave tomorrow.
 *
 * Emails about documents go when the booking is confirmed, then 21 and 7 days
 * before leaving (src/lib/documents/requests.ts). The phone fills the gaps
 * between them and never speaks on a day an email went.
 */
import type { PrismaClient } from "@prisma/client";
import { indiaDay } from "@/lib/attribution";
import { allTrips } from "@/data/queries";
import type { OriginCity } from "@/data/types";
import { canCollect, docBookingSelect, tripOf, type DocBooking } from "@/lib/documents/service";
import { setOffAt } from "@/lib/leave";
import { piiReady } from "@/lib/pii";
import { addDays, tripSlugOf } from "@/lib/reviews/eligibility";
import { SAMPLE_PREFIX } from "@/lib/sample-bookings";
import { clock12, meetingPoint, shortDay } from "@/lib/trip-stage";
import { visaDoneBy } from "@/lib/visas/rules";
import { visaRuleOf } from "@/lib/visas/service";
import { placeOf } from "./events";
import { travellerFirstName } from "./people";
import { noTable, notify } from "./send";
import * as words from "./words";

/** Days before the documents are due. The last one is the day itself. */
const DUE_IN = [14, 5, 0];
/** With no visa to wait for, a week is enough to check a passport. */
const DUE_BEFORE_LEAVING = 7;
/** They were asked when they booked. Give them this long before asking again. */
const LET_BE_DAYS = 3;

/** What the guest still has to send. What was sent back has its own notification. */
async function missing(prisma: PrismaClient, b: DocBooking): Promise<{ index: number; what: string }[]> {
  const rule = visaRuleOf(b);
  const [docs, visas] = await Promise.all([
    prisma.travellerDocument.findMany({ where: { bookingId: b.id, purgedAt: null }, select: { travellerIndex: true, status: true } }),
    rule && rule.route !== "NONE" ? prisma.travellerVisa.findMany({ where: { bookingId: b.id, purgedAt: null }, select: { travellerIndex: true, status: true } }).catch(() => null) : [],
  ]);
  const paper = tripOf(b).passportOnly ? "passport" : "ID";
  return Array.from({ length: b.travellers }, (_, index) => index).flatMap((index) => {
    const doc = docs.find((d) => d.travellerIndex === index)?.status;
    if (!doc || doc === "REJECTED") return [{ index, what: paper }];
    if (!rule || rule.route === "NONE" || !visas) return [];
    const visa = visas.find((v) => v.travellerIndex === index)?.status ?? "NOT_STARTED";
    return visa === "NOT_STARTED" || visa === "REJECTED" ? [{ index, what: rule.route === "TEAM" ? "visa photo" : "visa" }] : [];
  });
}

async function documents(prisma: PrismaClient, b: DocBooking, today: string) {
  const trip = tripOf(b);
  if (!piiReady() || !trip.dates || !canCollect(b, today)) return null;
  const asked = await prisma.documentRequest.findUnique({ where: { bookingId: b.id }, select: { lastSentAt: true } });
  if (!trip.passportOnly && !asked) return null;
  if (asked?.lastSentAt && indiaDay(asked.lastSentAt) === today) return null;
  if (addDays(indiaDay(b.createdAt), LET_BE_DAYS) > today) return null;
  const rule = visaRuleOf(b);
  const by = rule && rule.route !== "NONE" ? visaDoneBy(rule, trip.dates.start) : addDays(trip.dates.start, -DUE_BEFORE_LEAVING);
  // The latest moment that has come. Earlier ones that were missed are not made up for.
  const step = DUE_IN.filter((n) => today >= addDays(by, -n)).at(-1);
  if (step === undefined) return null;
  const left = await missing(prisma, b);
  if (left.length === 0) return null;
  const place = placeOf(trip.name);
  const line =
    step === 0
      ? words.documentsToday({ place })
      : left.length === 1
        ? words.oneDocumentLeft({ name: await travellerFirstName(prisma, b, left[0].index), what: left[0].what, place, by: shortDay(by) })
        : words.documentsLeft({ count: left.length, place, by: shortDay(by) });
  return notify(prisma, { key: `documents:${b.id}:${step}`, kind: "documents", userId: b.userId, words: line, path: `/documents/${b.bookingNumber}`, atNight: "wait" });
}

/** The day before they set off. Trips abroad also get an email three days before, never on this day. */
async function leaving(prisma: PrismaClient, b: DocBooking, today: string) {
  const slug = b.package.slug;
  const trip = allTrips().find((t) => t.slug === tripSlugOf(slug));
  const { dates, name, passportOnly } = tripOf(b);
  if (!trip || !dates) return null;
  const place = placeOf(name);
  const city = slug.split("--")[2] as OriginCity | undefined;
  const leg = !passportOnly && city ? trip.transit?.[city]?.[0] : undefined;
  const off = setOffAt(dates.start, leg?.depart);
  const tomorrow = addDays(today, 1);
  if ((off?.date ?? dates.start) !== tomorrow) return null;
  const meet = meetingPoint(trip.assembly);
  const line =
    off && leg
      ? words.leaveTomorrow({ place, time: clock12(off.time), from: leg.from })
      : passportOnly || !meet
        ? words.flyTomorrow({ place })
        : words.meetTomorrow({ place, time: clock12(meet.time), at: meet.place });
  return notify(prisma, { key: `leaving:${b.id}`, kind: "travel", userId: b.userId, words: line, path: `/booked/${b.bookingNumber}`, atNight: "wait" });
}

export async function runReminders(prisma: PrismaClient, today = indiaDay()) {
  const run = { sent: 0, failed: 0 };
  try {
    // Only guests with a phone signed in: nobody else can get one.
    const bookings = await prisma.booking.findMany({ where: { status: "CONFIRMED", user: { pushDevices: { some: {} } } }, select: docBookingSelect });
    for (const b of bookings) {
      if (b.bookingNumber.startsWith(SAMPLE_PREFIX)) continue;
      for (const did of [await documents(prisma, b, today), await leaving(prisma, b, today)]) {
        if (did === "sent") run.sent++;
        if (did === "failed") run.failed++;
      }
    }
    return run;
  } catch (e) {
    if (noTable(e)) return { ...run, reason: "Notification tables not added yet." };
    throw e;
  }
}
