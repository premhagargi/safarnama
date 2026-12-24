/** Something happened to a booking, a document or a question: tell the guest's phone. Called beside the email for the same thing. */
import type { PrismaClient } from "@prisma/client";
import { dateSpan } from "@/lib/leave";
import { findDocBooking, tripOf, type DocBooking } from "@/lib/documents/service";
import { isDemoPaymentId } from "@/lib/razorpay";
import { visaRuleOf } from "@/lib/visas/service";
import { travellerFirstName } from "./people";
import { notify, type Outcome } from "./send";
import * as words from "./words";

export const placeOf = (tripName: string) => tripName.split(":")[0].trim();
const datesOf = (b: DocBooking) => {
  const d = tripOf(b).dates;
  return d ? dateSpan(d.start, d.end) : "your dates";
};
const byId = async (prisma: PrismaClient, bookingId: string) => {
  const row = await prisma.booking.findUnique({ where: { id: bookingId }, select: { bookingNumber: true } });
  return row && findDocBooking(prisma, row.bookingNumber);
};
type Did = Promise<Outcome | null>;

export async function pushBookingConfirmed(prisma: PrismaClient, bookingId: string): Did {
  const b = await byId(prisma, bookingId);
  if (!b || b.status !== "CONFIRMED") return null;
  return notify(prisma, { key: `booked:${b.id}`, kind: "bookings", userId: b.userId, words: words.booked({ place: placeOf(tripOf(b).name), dates: datesOf(b) }), path: `/booked/${b.bookingNumber}`, atNight: "drop" });
}

/** Only when we cancelled it. A guest who cancels sees it on the screen they did it on. */
export async function pushCancelled(prisma: PrismaClient, bookingId: string): Did {
  const b = await byId(prisma, bookingId);
  if (!b || b.status !== "CANCELLED") return null;
  return notify(prisma, { key: `cancelled:${b.id}`, kind: "bookings", userId: b.userId, words: words.cancelledByUs({ place: placeOf(tripOf(b).name), dates: datesOf(b) }), path: `/booked/${b.bookingNumber}`, atNight: "wait" });
}

export async function pushRefund(prisma: PrismaClient, refundId: string): Did {
  const r = await prisma.refund.findUnique({ where: { id: refundId }, select: { id: true, status: true, bookingId: true, payment: { select: { gatewayPaymentId: true } } } });
  const b = r && r.status !== "FAILED" ? await byId(prisma, r.bookingId) : null;
  if (!r || !b) return null;
  const to = { userId: b.userId, path: `/booked/${b.bookingNumber}`, atNight: "wait" } as const;
  const place = placeOf(tripOf(b).name);
  if (isDemoPaymentId(r.payment?.gatewayPaymentId)) return notify(prisma, { ...to, key: `refund:${r.id}`, kind: "bookings", words: words.refundDemo({ place }) });
  if (r.status !== "PROCESSED" && b.status === "CANCELLED") return notify(prisma, { ...to, key: `cancelled:${b.id}`, kind: "bookings", words: words.cancelledWithRefund({ place }) });
  const done = r.status === "PROCESSED";
  return notify(prisma, { ...to, key: `refund:${r.id}${done ? ":done" : ""}`, kind: "refunds", words: done ? words.refundDone({ place }) : words.refundSent({ place }) });
}

export async function pushSentBack(prisma: PrismaClient, bookingId: string, index: number, what: "document" | "visa", eventId: string): Did {
  const b = await byId(prisma, bookingId);
  if (!b) return null;
  const trip = tripOf(b);
  const thing = what === "visa" ? "visa" : trip.passportOnly ? "passport" : "ID";
  return notify(prisma, { key: `sent-back:${eventId}`, kind: "documents", userId: b.userId, words: words.sentBack({ name: await travellerFirstName(prisma, b, index), what: thing, place: placeOf(trip.name) }), path: `/documents/${b.bookingNumber}`, atNight: "wait" });
}

export async function pushVisaReady(prisma: PrismaClient, bookingId: string, index: number, eventId: string): Did {
  const b = await byId(prisma, bookingId);
  const rule = b && visaRuleOf(b);
  if (!b || !rule) return null;
  return notify(prisma, { key: `visa-ready:${eventId}`, kind: "documents", userId: b.userId, words: words.visaReady({ name: await travellerFirstName(prisma, b, index), country: rule.country }), path: `/documents/${b.bookingNumber}`, atNight: "wait" });
}

/** A guest who wrote to us is waiting for this one, so at night it still arrives, without a sound. */
export async function pushHelpReply(prisma: PrismaClient, ticketId: string, messageId: string): Did {
  const t = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { ticketNumber: true, userId: true } });
  if (!t?.userId) return null;
  return notify(prisma, { key: `help:${messageId}`, kind: "help", userId: t.userId, words: words.helpReply({ number: t.ticketNumber }), path: `/help/${t.ticketNumber}`, atNight: "hush" });
}
