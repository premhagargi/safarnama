/**
 * GET  What cancelling now would refund.
 * POST Cancel. The guest confirms the amount they were shown; if the policy
 *      has moved on since (a day passed), nothing happens and they see it again.
 */
import { NextRequest } from "next/server";
import type { PrismaClient } from "@prisma/client";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, notFound, ok, serverError, unauthorized } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { releaseBooking, LedgerConflictError } from "@/lib/seat-ledger";
import { issueRefund } from "@/lib/issue-refund";
import { sendCancellationEmail } from "@/lib/email";
import { afterResponse } from "@/lib/whatsapp/outbox";
import { emailTeamGuestCancelled } from "@/lib/mail/journey";
import { cancelQuote, findOwnBooking, type OwnBooking } from "@/lib/guest-cancel";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ bookingNumber: string }> };

type Loaded = { response: Response } | { response?: undefined; prisma: PrismaClient; booking: OwnBooking; userId: string };

async function load(req: NextRequest, { params }: Ctx): Promise<Loaded> {
  const auth = getAuthFromRequest(req);
  if (!auth) return { response: unauthorized() };
  const prisma = getPrisma();
  if (!prisma) return { response: serverError("Database not configured") };
  const booking = await findOwnBooking(prisma, (await params).bookingNumber, auth.sub);
  if (!booking) return { response: notFound("Booking") };
  return { prisma, booking, userId: auth.sub };
}

export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const found = await load(req, ctx);
    if (found.response) return found.response;
    return ok(cancelQuote(found.booking));
  } catch (e) {
    console.error("[user/bookings/cancel:GET]", e);
    return serverError();
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const found = await load(req, ctx);
    if (found.response) return found.response;
    const { prisma, booking, userId } = found;
    const body = (await req.json().catch(() => ({}))) as { expectedRefund?: unknown };

    return await withIdempotency(
      { prisma, scope: "user.booking.cancel", key: readIdempotencyKey(req.headers), userId, body: { bookingNumber: booking.bookingNumber, ...body }, required: true },
      async () => {
        const quote = cancelQuote(booking);
        if (!quote.allowed) return err(quote.reason, 409, "NOT_CANCELLABLE");
        if (Number(body.expectedRefund) !== quote.refund) return err("The refund amount has changed. Check it and confirm again.", 409, "QUOTE_CHANGED");

        try {
          if (quote.refund > 0) {
            const res = await issueRefund(prisma, "GUEST", {
              bookingNumber: booking.bookingNumber,
              amount: quote.refund,
              cancelBooking: true,
              reason: "GUEST_CANCELLATION",
              policyApplied: `${quote.label}: ${quote.percent}% back`,
            });
            if (!res.ok) return res;
          } else {
            await prisma.$transaction((tx) => releaseBooking(tx, booking.id, "CANCELLED"));
          }
        } catch (e) {
          if (e instanceof LedgerConflictError) return err(e.message, 409);
          throw e;
        }
        // The email and the team's heads-up go after the reply, so a slow mailbox never holds up the cancel.
        afterResponse("cancel email", async () => {
          await sendCancellationEmail({ to: booking.leadEmail, name: booking.leadName, tripName: quote.tripName, reference: booking.bookingNumber, paid: quote.paid, refund: quote.refund });
          await emailTeamGuestCancelled(prisma, booking.id, quote.refund);
        });
        return ok({ cancelled: true, refund: quote.refund });
      }
    );
  } catch (e) {
    console.error("[user/bookings/cancel:POST]", e);
    return serverError();
  }
}
