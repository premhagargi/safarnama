/**
 * The lead guest's split of a booking.
 * GET     The shares, each with its private link, and what's left.
 * POST    {}                     Splits an unpaid booking, one equal share per traveller.
 * POST    { pay: "mine" }        The lead pays their own share.
 * POST    { pay: "rest" }        The lead pays every share still unpaid (any time; asked once 48 hours pass).
 * DELETE                         Takes the split away while nobody has paid.
 * The booking must be the signed-in guest's: by account, or by the email their sign-in proved.
 */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, notFound, ok, serverError, unauthorized } from "@/lib/api";
import { PAYMENTS_ENABLED } from "@/lib/payments-mode";
import { SplitRefused, cancelSplit, payShares, sharePath, sharesOf, splitSummary, startSplit } from "@/lib/split-pay";
import { afterConfirmed } from "@/lib/split-pay-after";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ bookingNumber: string }> };
// Guests read this: no setup details. (The team sees the SQL file on the CRM setup card.)
const NOT_READY = "Splitting a payment isn't available yet. You can pay for everyone, or write to us.";

async function own(req: NextRequest, ctx: Ctx) {
  const auth = getAuthFromRequest(req);
  if (!auth) return { response: unauthorized() };
  const prisma = getPrisma();
  if (!prisma) return { response: serverError("Database not configured") };
  const user = await prisma.user.findUnique({ where: { id: auth.sub }, select: { email: true } });
  if (!user) return { response: unauthorized("User not found") };
  const owners: Prisma.BookingWhereInput[] = [{ userId: auth.sub }];
  if (user.email) owners.push({ leadEmail: user.email.toLowerCase() });
  const booking = await prisma.booking.findFirst({
    where: { bookingNumber: decodeURIComponent((await ctx.params).bookingNumber), OR: owners },
    select: { id: true, status: true, travellers: true, totalAmount: true, leadName: true, bookingNumber: true },
  });
  if (!booking) return { response: notFound("Booking") };
  return { prisma, booking };
}

const view = async (prisma: NonNullable<ReturnType<typeof getPrisma>>, bookingId: string) => {
  const shares = await sharesOf(prisma, bookingId);
  if (shares === null) return { ready: false, shares: [], summary: null };
  return {
    ready: true,
    shares: shares.map((s) => ({ ...s, path: s.paidAt ? null : sharePath(s.id) })),
    summary: shares.length ? splitSummary(shares) : null,
  };
};

export async function GET(req: NextRequest, ctx: Ctx) {
  const found = await own(req, ctx);
  if (found.response) return found.response;
  try {
    return ok(await view(found.prisma, found.booking.id));
  } catch (e) {
    console.error("[user/bookings/split GET]", e);
    return serverError();
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  if (PAYMENTS_ENABLED) return err("Splitting a payment isn't available with live payments yet.", 404, "NOT_FOUND");
  const found = await own(req, ctx);
  if (found.response) return found.response;
  const { prisma, booking } = found;
  const body = (await req.json().catch(() => ({}))) as { pay?: unknown };
  try {
    if (body?.pay === "mine" || body?.pay === "rest") {
      const shares = await sharesOf(prisma, booking.id);
      if (shares === null) return err(NOT_READY, 503, "NOT_READY");
      if (!shares.length) return err("This booking isn't split.", 409, "NOT_SPLIT");
      const lead = shares.find((s) => s.position === 1)!;
      const paid = await payShares(prisma, booking.id, body.pay === "mine" ? [lead.id] : "all-unpaid", body.pay === "rest");
      if (paid.firstConfirmation) afterConfirmed(prisma, booking.id);
      return ok({ ...(await view(prisma, booking.id)), paid: paid.amount });
    }
    const record = await prisma.inquiry.findFirst({ where: { kind: "TRIP", subject: booking.bookingNumber }, select: { payload: true } });
    const manifest = ((record?.payload ?? {}) as { manifest?: { fullName?: unknown }[] }).manifest ?? [];
    await startSplit(prisma, booking, manifest.map((t) => String(t?.fullName ?? "")));
    return ok(await view(prisma, booking.id), 201);
  } catch (e) {
    if (e instanceof SplitRefused) return err(e.message, e.status, e.code);
    if ((e as { code?: string })?.code === "P2021") return err(NOT_READY, 503, "NOT_READY");
    console.error("[user/bookings/split POST]", e);
    return serverError("We couldn't finish that. Nothing was charged. Try again.");
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const found = await own(req, ctx);
  if (found.response) return found.response;
  try {
    await cancelSplit(found.prisma, found.booking.id);
    return ok(await view(found.prisma, found.booking.id));
  } catch (e) {
    if (e instanceof SplitRefused) return err(e.message, e.status, e.code);
    if ((e as { code?: string })?.code === "P2021") return err(NOT_READY, 503, "NOT_READY");
    console.error("[user/bookings/split DELETE]", e);
    return serverError();
  }
}
