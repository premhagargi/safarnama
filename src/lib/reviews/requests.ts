/**
 * Asking for reviews by email: once two days after the trip, once more at day
 * seven if nothing came back. Every eligible guest is asked, whatever we expect
 * them to say. ReviewRequest.dedupeKey makes each ask happen once.
 */
import { Prisma, type PrismaClient, type ReviewRequest } from "@prisma/client";
import { emailConfigured, sendReviewRequestEmail } from "@/lib/email";
import { indiaDay } from "@/lib/attribution";
import { isTestEmail } from "@/lib/test-data";
import { addDays, isDemoBooking, reviewBookingSelect, reviewEligibility, tripDates, tripNameOf, type ReviewBooking } from "./eligibility";
import { reviewUrl } from "./link";

/** Trips that ended before this are never emailed automatically. Staff can still send a link. */
export const REVIEWS_START = "2026-12-17";
const FIRST_AFTER_DAYS = 2;
const REMIND_AFTER_DAYS = 7;
const REMINDER_GAP_DAYS = 4;
/** Past this, asking is odd. It also keeps the daily job's search small. */
const STOP_AFTER_DAYS = 30;
const MAX_ATTEMPTS = 3;

type Kind = "FIRST" | "REMINDER" | "MANUAL";
export type SendResult = "sent" | "failed" | "already";

const isDuplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Claims the row first, so two runs at once can't both send. A failed send is tried again on a later run. */
async function send(prisma: PrismaClient, booking: ReviewBooking, kind: Kind, dedupeKey: string): Promise<SendResult> {
  let row: ReviewRequest;
  try {
    row = await prisma.reviewRequest.create({ data: { dedupeKey, bookingId: booking.id, kind, attempts: 1 } });
  } catch (e) {
    if (!isDuplicate(e)) throw e;
    const claimed = await prisma.reviewRequest.updateMany({
      where: { dedupeKey, status: "FAILED", attempts: { lt: MAX_ATTEMPTS } },
      data: { status: "QUEUED", attempts: { increment: 1 }, error: null },
    });
    if (!claimed.count) return "already";
    row = await prisma.reviewRequest.findUniqueOrThrow({ where: { dedupeKey } });
  }
  const sent = await sendReviewRequestEmail({
    to: booking.leadEmail,
    name: booking.leadName,
    tripName: tripNameOf(booking.package.slug, booking.package.name),
    url: reviewUrl(booking.bookingNumber),
    reminder: kind === "REMINDER",
  });
  await prisma.reviewRequest.update({
    where: { id: row.id },
    data: sent ? { status: "SENT", sentAt: new Date() } : { status: "FAILED", error: "The email didn't go out." },
  });
  return sent ? "sent" : "failed";
}

/** Staff pressed "Send review email". One per key, so a double click sends one mail. */
export const sendReviewLinkNow = (prisma: PrismaClient, booking: ReviewBooking, key: string) =>
  send(prisma, booking, "MANUAL", `manual:${booking.id}:${key}`);

export const optOutKey = (bookingId: string) => `optout:${bookingId}`;

export interface RequestRun {
  sent: number;
  failed: number;
  skipped: number;
  /** Set when nothing could be sent, or the run stopped early. */
  reason?: string;
}

export async function runReviewRequests(prisma: PrismaClient, budgetMs = 40_000, today = indiaDay()): Promise<RequestRun> {
  const run: RequestRun = { sent: 0, failed: 0, skipped: 0 };
  if (!emailConfigured()) return { ...run, reason: "Site email isn't set up (SMTP_USER and SMTP_PASS)." };
  const stopAt = Date.now() + budgetMs;

  // Departures that ended inside the asking window, then only their bookings.
  const oldest = addDays(today, -STOP_AFTER_DAYS);
  const newest = addDays(today, -FIRST_AFTER_DAYS);
  const ends = new Map<string, string>();
  for (const p of await prisma.package.findMany({ select: { id: true, slug: true, durationDays: true } })) {
    const end = tripDates(p.slug, p.durationDays)?.end;
    if (end && end >= REVIEWS_START && end >= oldest && end <= newest) ends.set(p.id, end);
  }
  if (!ends.size) return run;

  const bookings = await prisma.booking.findMany({
    where: { packageId: { in: [...ends.keys()] }, status: { in: ["CONFIRMED", "COMPLETED"] } },
    select: { ...reviewBookingSelect, packageId: true },
    orderBy: { createdAt: "asc" },
  });
  const ids = bookings.map((b) => b.id);
  const [reviews, requests] = await Promise.all([
    prisma.review.findMany({ where: { bookingId: { in: ids } }, select: { bookingId: true } }),
    prisma.reviewRequest.findMany({ where: { bookingId: { in: ids } } }),
  ]);
  const reviewed = new Set(reviews.map((r) => r.bookingId));

  for (const b of bookings) {
    const asked = requests.filter((r) => r.bookingId === b.id);
    if (reviewed.has(b.id) || isDemoBooking(b) || isTestEmail(b.leadEmail) || asked.some((r) => r.kind === "OPT_OUT") || !reviewEligibility(b, today).ok) {
      run.skipped++;
      continue;
    }
    const lastSent = asked.filter((r) => r.status === "SENT" && r.sentAt).sort((x, y) => y.sentAt!.getTime() - x.sentAt!.getTime())[0];
    let kind: "FIRST" | "REMINDER" = "FIRST";
    if (lastSent) {
      const rested = indiaDay(lastSent.sentAt!) <= addDays(today, -REMINDER_GAP_DAYS);
      if (ends.get(b.packageId)! > addDays(today, -REMIND_AFTER_DAYS) || !rested) {
        run.skipped++;
        continue;
      }
      kind = "REMINDER";
    }
    if (Date.now() > stopAt) return { ...run, reason: "Out of time. The rest go out on the next run." };
    const result = await send(prisma, b, kind, `${kind.toLowerCase()}:${b.id}`);
    if (result === "already") run.skipped++;
    else run[result]++;
  }
  return run;
}
