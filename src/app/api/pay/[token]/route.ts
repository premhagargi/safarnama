/**
 * A friend's share of a group booking, from their private link.
 * GET   What the share is: trip, dates, amount, who it's for, paid or not.
 * POST  Pays it (demo checkout: no money moves). No sign-in: the link is the key,
 *       it pays only that share, and paying twice pays once.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { err, notFound, ok, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { PAYMENTS_ENABLED } from "@/lib/payments-mode";
import { tripDates, tripNameOf } from "@/lib/reviews/eligibility";
import { SplitRefused, payShares, readShareToken } from "@/lib/split-pay";
import { afterConfirmed } from "@/lib/split-pay-after";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ token: string }> };

async function load(token: string) {
  const id = readShareToken(token);
  const prisma = getPrisma();
  if (!id || !prisma) return null;
  const share = await prisma.paymentShare.findUnique({ where: { id } }).catch(() => null);
  if (!share) return null;
  const booking = await prisma.booking.findUnique({
    where: { id: share.bookingId },
    select: { id: true, status: true, leadName: true, bookingNumber: true, package: { select: { slug: true, name: true, durationDays: true } } },
  });
  return booking ? { prisma, share, booking } : null;
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  const found = await load((await ctx.params).token);
  if (!found) return notFound("This payment link");
  const { share, booking } = found;
  const dates = tripDates(booking.package.slug, booking.package.durationDays);
  return ok({
    trip: tripNameOf(booking.package.slug, booking.package.name),
    start: dates?.start ?? null,
    end: dates?.end ?? null,
    for: share.label,
    from: booking.leadName.trim().split(/\s+/)[0],
    amount: Number(share.amount),
    paidAt: share.paidAt?.toISOString() ?? null,
    paidByLead: share.paidByLead,
    open: ["PENDING", "PAYMENT_INITIATED", "CONFIRMED"].includes(booking.status),
  });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  if (PAYMENTS_ENABLED) return err("This link pays with the demo checkout, which is off while live payments are on.", 404, "NOT_FOUND");
  if (!checkRateLimit(`share-pay:${getClientIp(req)}`, 20, 10 * 60 * 1000).allowed) return err("Too many tries. Wait a few minutes.", 429, "RATE_LIMITED");
  const found = await load((await ctx.params).token);
  if (!found) return notFound("This payment link");
  try {
    const paid = await payShares(found.prisma, found.booking.id, [found.share.id], false);
    if (paid.firstConfirmation) afterConfirmed(found.prisma, found.booking.id);
    return ok({ paid: paid.amount, alreadyPaid: paid.paidShares === 0 });
  } catch (e) {
    if (e instanceof SplitRefused) return err(e.message, e.status, e.code);
    console.error("[pay/share]", e);
    return serverError("We couldn't finish the payment. Nothing was charged. Try again.");
  }
}
