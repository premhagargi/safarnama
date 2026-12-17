/**
 * A guest cancelling their own booking: what they'd get back under the policy,
 * and whether it can be done without the team.
 */
import type { PrismaClient } from "@prisma/client";
import { daysUntil, refundTerms, type RefundTerms } from "@/lib/cancellation-policy";
import { fromPaise, toPaise } from "@/lib/refund-ledger";
import { tripDates, tripNameOf } from "@/lib/reviews/eligibility";

export type CancelQuote =
  | { allowed: false; reason: string; askTeam: boolean }
  | ({ allowed: true; paid: number; tripName: string; daysLeft: number | null } & RefundTerms);

export async function findOwnBooking(prisma: PrismaClient, bookingNumber: string, userId: string) {
  return prisma.booking.findFirst({
    where: { bookingNumber, userId },
    select: {
      id: true,
      bookingNumber: true,
      status: true,
      leadName: true,
      leadEmail: true,
      createdAt: true,
      package: { select: { slug: true, name: true, durationDays: true } },
      payments: { select: { id: true, amount: true, status: true, gatewayPaymentId: true, refunds: { select: { amount: true, status: true } } } },
    },
  });
}

export type OwnBooking = NonNullable<Awaited<ReturnType<typeof findOwnBooking>>>;

export function cancelQuote(b: OwnBooking, now = new Date()): CancelQuote {
  const no = (reason: string, askTeam = false) => ({ allowed: false as const, reason, askTeam });
  if (!["PENDING", "PAYMENT_INITIATED", "CONFIRMED"].includes(b.status)) return no("This booking can't be cancelled.");
  const departure = tripDates(b.package.slug, b.package.durationDays)?.start ?? null;
  const days = departure ? daysUntil(departure, now) : null;
  if (days !== null && days <= 0) return no("The trip has started. Speak to your host or write to us.", true);

  const paidRows = b.payments.filter((p) => p.status === "CAPTURED" || p.status === "PARTIAL_REFUND");
  const paidPaise = paidRows.reduce(
    (sum, p) => sum + toPaise(p.amount) - p.refunds.filter((r) => r.status !== "FAILED").reduce((s, r) => s + toPaise(r.amount), 0),
    0
  );
  const paid = fromPaise(Math.max(0, paidPaise));
  // Anything the automatic path can't settle cleanly goes to a person.
  if (paid > 0 && (paidRows.length > 1 || !paidRows[0].gatewayPaymentId)) return no("We need to refund this one by hand. Send us a request and we'll do it.", true);
  if (departure === null) return no("We need to check this departure. Send us a request.", true);

  return { allowed: true, paid, tripName: tripNameOf(b.package.slug, b.package.name), daysLeft: days, ...refundTerms(paid, departure, b.createdAt, now) };
}
