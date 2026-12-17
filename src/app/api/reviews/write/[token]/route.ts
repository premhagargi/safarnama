/**
 * POST /api/reviews/write/<token>   { rating, body, displayName, publishConsent }
 * Saves the guest's review for the one booking the token names. Sending it
 * again updates the same review, until the team approves it.
 */
import { NextRequest } from "next/server";
import { ok, err, serverError } from "@/lib/api";
import { getPrisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { readReviewToken } from "@/lib/reviews/link";
import { findReviewBooking, reviewEligibility, tripDates, tripSlugOf } from "@/lib/reviews/eligibility";
import { REVIEW_MAX, REVIEW_NAME_MAX } from "@/lib/reviews/rules";

export const dynamic = "force-dynamic";

const LOCKED = "Your review is already on the site, so it can't be changed here. Write to us if something needs fixing.";
const BAD_LINK = "This review link has expired or isn't complete.";

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!checkRateLimit(`review:${getClientIp(req)}`, 20, 10 * 60_000).allowed) {
      return err("Too many tries. Please wait a few minutes.", 429, "RATE_LIMITED");
    }
    const bookingNumber = readReviewToken((await params).token);
    if (!bookingNumber) return err(BAD_LINK, 401, "BAD_LINK");

    const input = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const rating = input?.rating;
    const body = typeof input?.body === "string" ? input.body.trim() : "";
    const displayName = typeof input?.displayName === "string" ? input.displayName.trim().replace(/\s+/g, " ") : "";
    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) return err("Choose a star rating", 400);
    if (body.length < 10) return err("Tell us a little more, at least a sentence", 400);
    if (body.length > REVIEW_MAX) return err(`Keep it under ${REVIEW_MAX} characters`, 400);
    if (!displayName || displayName.length > REVIEW_NAME_MAX) return err("Add the name to show with your review", 400);

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");
    const booking = await findReviewBooking(prisma, bookingNumber);
    if (!booking) return err(BAD_LINK, 401, "BAD_LINK");
    const can = reviewEligibility(booking);
    if (!can.ok) return err(can.message, 409, can.code);

    const content = { rating, body, displayName, publishConsent: input?.publishConsent === true };
    // Never over an approved review, even if the team approves it this very moment.
    const edit = () =>
      prisma.review.updateMany({
        where: { bookingId: booking.id, status: { not: "APPROVED" } },
        data: { ...content, status: "PENDING", rejectReason: null, moderatedAt: null, moderatedById: null },
      });
    if ((await edit()).count) return ok({ saved: true });
    if (await prisma.review.findUnique({ where: { bookingId: booking.id }, select: { id: true } })) return err(LOCKED, 409, "PUBLISHED");
    try {
      await prisma.review.create({
        data: {
          ...content,
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          tripSlug: tripSlugOf(booking.package.slug),
          departureStart: tripDates(booking.package.slug, booking.package.durationDays)?.start ?? null,
        },
      });
    } catch (e) {
      // Two sends at the same moment: the second one becomes an edit.
      if ((e as { code?: string }).code !== "P2002") throw e;
      if (!(await edit()).count) return err(LOCKED, 409, "PUBLISHED");
    }
    return ok({ saved: true }, 201);
  } catch (e) {
    console.error("[reviews/write]", e);
    return serverError("We couldn't save your review. Please try again.");
  }
}
