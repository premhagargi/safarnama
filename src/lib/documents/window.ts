/**
 * When a booking's passports page takes uploads.
 *
 * - It closes once everything the guest has to send is in. If the team sends
 *   something back, that traveller is missing again and the page opens again.
 * - It also closes OPEN_DAYS after the link was last sent (or the booking was
 *   made, or something was last sent back). The team's "Send a fresh link", and
 *   the automatic reminders, start a new window.
 * - Departure day always closes it (canCollect).
 *
 * 14 days: long enough to find a passport and get a photo taken, short enough
 * that an old email isn't a standing way in. The page also needs the booking's
 * own account signed in, so this is a second lock, not the only one.
 */
import type { PrismaClient } from "@prisma/client";
import { visaRuleOf } from "@/lib/visas/service";
import type { DocBooking } from "./service";

export const OPEN_DAYS = 14;

export type UploadWindow = { state: "open" | "done" | "expired"; closesAt: Date };

export async function uploadWindow(prisma: PrismaClient, booking: DocBooking, now = new Date()): Promise<UploadWindow> {
  const [request, docs, visas] = await Promise.all([
    prisma.documentRequest.findUnique({ where: { bookingId: booking.id }, select: { lastSentAt: true } }),
    prisma.travellerDocument.findMany({ where: { bookingId: booking.id, purgedAt: null }, select: { travellerIndex: true, status: true, updatedAt: true } }),
    prisma.travellerVisa
      .findMany({ where: { bookingId: booking.id, purgedAt: null }, select: { travellerIndex: true, status: true, updatedAt: true } })
      .catch(() => null),
  ]);
  const rule = visaRuleOf(booking);
  const needsVisa = !!rule && rule.route !== "NONE" && visas !== null;

  const sentBack = [...docs, ...(visas ?? [])].filter((x) => x.status === "REJECTED").map((x) => x.updatedAt.getTime());
  const from = Math.max(booking.createdAt.getTime(), request?.lastSentAt?.getTime() ?? 0, ...sentBack);
  const closesAt = new Date(from + OPEN_DAYS * 86_400_000);

  const done = Array.from({ length: booking.travellers }, (_, i) => i).every((i) => {
    const doc = docs.find((d) => d.travellerIndex === i);
    if (!doc || doc.status === "REJECTED") return false;
    if (!needsVisa) return true;
    const st = visas!.find((v) => v.travellerIndex === i)?.status;
    return !!st && st !== "NOT_STARTED" && st !== "REJECTED";
  });

  if (done) return { state: "done", closesAt };
  return { state: now > closesAt ? "expired" : "open", closesAt };
}

export const windowError = (w: UploadWindow) =>
  w.state === "done"
    ? { message: "Everything for this booking is in. If something needs changing, we'll send you a fresh link.", code: "DONE" }
    : { message: "This page has closed. Ask us and we'll send you a fresh link.", code: "EXPIRED" };
