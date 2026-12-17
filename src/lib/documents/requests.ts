/**
 * Emails the upload link for trips that leave India (and any booking staff asked
 * for): once when the booking is confirmed, then 21 and 7 days before leaving
 * if something is still missing. Three emails at most from this job.
 */
import type { PrismaClient } from "@prisma/client";
import { indiaDay } from "@/lib/attribution";
import { emailConfigured, sendDocumentRequestEmail } from "@/lib/email";
import { piiReady } from "@/lib/pii";
import { addDays, isDemoBooking } from "@/lib/reviews/eligibility";
import { isTestEmail } from "@/lib/test-data";
import { docsUrl } from "./link";
import { canCollect, docBookingSelect, tripOf, type DocBooking } from "./service";

const REMIND_DAYS_BEFORE = [21, 7];
const MAX_AUTO = 3;

/** Sends one email and records it. */
export async function sendDocumentLink(prisma: PrismaClient, booking: DocBooking, reminder: boolean): Promise<boolean> {
  const trip = tripOf(booking);
  return sendDocumentRequestEmail({
    to: booking.leadEmail,
    name: booking.leadName,
    tripName: trip.name,
    url: docsUrl(booking.bookingNumber, trip.dates!.start),
    passport: trip.passportOnly,
    reminder,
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
    if (!(tripOf(b).passportOnly || request) || !canCollect(b, today) || isDemoBooking(b) || isTestEmail(b.leadEmail)) continue;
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
