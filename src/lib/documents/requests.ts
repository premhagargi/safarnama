/**
 * Emails the upload link for trips that leave India (and any booking staff asked
 * for): once when the booking is confirmed, then 21 and 7 days before leaving
 * if something is still missing. Three emails at most from this job.
 * Bookings from the demo checkout count: while real payments are off, every
 * guest books that way. Seeded sample bookings and test addresses never do.
 */
import type { PrismaClient } from "@prisma/client";
import { indiaDay } from "@/lib/attribution";
import { emailConfigured, sendDocumentRequestEmail } from "@/lib/email";
import { piiReady } from "@/lib/pii";
import { addDays } from "@/lib/reviews/eligibility";
import { SAMPLE_PREFIX } from "@/lib/sample-bookings";
import { isTestEmail } from "@/lib/test-data";
import { docsUrl } from "./link";
import { visaRuleOf } from "@/lib/visas/service";

const day = (d: string, withYear: boolean) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
/** "10–14 Jan 2027", or "28 Dec 2026 – 2 Jan 2027" across a month or year. */
function dateRange(start: string, end: string): string {
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))}–${day(end, true)}`;
  return `${day(start, start.slice(0, 4) !== end.slice(0, 4))} – ${day(end, true)}`;
}
import { canCollect, docBookingSelect, tripOf, type DocBooking } from "./service";

const REMIND_DAYS_BEFORE = [21, 7];
const MAX_AUTO = 3;

/** Sends one email and records it. */
export async function sendDocumentLink(prisma: PrismaClient, booking: DocBooking, reminder: boolean): Promise<boolean> {
  const trip = tripOf(booking);
  const rule = visaRuleOf(booking);
  return sendDocumentRequestEmail({
    to: booking.leadEmail,
    name: booking.leadName,
    tripName: trip.name,
    url: docsUrl(booking.bookingNumber),
    passport: trip.passportOnly,
    reminder,
    bookingNumber: booking.bookingNumber,
    dates: dateRange(trip.dates!.start, trip.dates!.end),
    travellers: booking.travellers,
    visa:
      !rule || rule.route === "NONE"
        ? null
        : rule.route === "TEAM"
          ? `a recent photo of each for the ${rule.country} visa, which we apply for`
          : `each traveller's approved ${rule.country} visa once you have it`,
  });
}

export async function runDocumentRequests(prisma: PrismaClient, budgetMs = 15_000, today = indiaDay()) {
  const run = { sent: 0, failed: 0 };
  if (!emailConfigured() || !piiReady()) return { ...run, reason: "Needs site email and PII_KEY." };
  const stopAt = Date.now() + budgetMs;

  const asked = await prisma.documentRequest.findMany();
  const bookings = await prisma.booking.findMany({ where: { status: "CONFIRMED" }, select: docBookingSelect, orderBy: { createdAt: "asc" } });
  const byBooking = new Map(asked.map((r) => [r.bookingId, r]));

  for (const b of bookings) {
    const request = byBooking.get(b.id);
    if (!(tripOf(b).passportOnly || request) || !canCollect(b, today) || b.bookingNumber.startsWith(SAMPLE_PREFIX) || isTestEmail(b.leadEmail)) continue;
    const have = await prisma.travellerDocument.count({ where: { bookingId: b.id, purgedAt: null, status: { not: "REJECTED" } } });
    if (have >= b.travellers) continue;

    const last = request?.lastSentAt ? indiaDay(request.lastSentAt) : null;
    if ((request?.autoSent ?? 0) >= MAX_AUTO) continue;
    // A reminder is due when a threshold has passed since the last email went.
    const start = tripOf(b).dates!.start;
    const due = !last || REMIND_DAYS_BEFORE.some((n) => today >= addDays(start, -n) && last < addDays(start, -n));
    if (!due) continue;
    if (Date.now() > stopAt) return { ...run, reason: "Out of time. The rest go out on the next run." };

    // Claim the send first, so two runs at once can't both email.
    await prisma.documentRequest.upsert({ where: { bookingId: b.id }, create: { bookingId: b.id }, update: {} });
    const claimed = await prisma.documentRequest.updateMany({
      where: { bookingId: b.id, lastSentAt: request?.lastSentAt ?? null },
      data: { lastSentAt: new Date(`${today}T10:00:00+05:30`), autoSent: { increment: 1 } },
    });
    if (!claimed.count) continue;
    if (await sendDocumentLink(prisma, b, !!last)) run.sent++;
    else {
      run.failed++;
      await prisma.documentRequest.update({ where: { bookingId: b.id }, data: { lastSentAt: request?.lastSentAt ?? null, autoSent: { decrement: 1 } } });
    }
  }
  return run;
}
