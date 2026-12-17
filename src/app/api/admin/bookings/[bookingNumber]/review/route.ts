/**
 * GET  /api/admin/bookings/<n>/review   Where this booking's review stands, and the guest's private link.
 * POST { action: "send" | "optout" | "optin" }   "send" needs an Idempotency-Key.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey } from "@/lib/idempotency";
import { emailConfigured } from "@/lib/email";
import { findReviewBooking, isDemoBooking, reviewEligibility } from "@/lib/reviews/eligibility";
import { reviewUrl } from "@/lib/reviews/link";
import { optOutKey, sendReviewLinkNow } from "@/lib/reviews/requests";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ bookingNumber: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const booking = await findReviewBooking(prisma, (await params).bookingNumber);
    if (!booking) return notFound("Booking not found");
    const [review, requests] = await Promise.all([
      prisma.review.findUnique({ where: { bookingId: booking.id }, select: { id: true, rating: true, status: true } }),
      prisma.reviewRequest.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: "desc" } }),
    ]);
    const can = reviewEligibility(booking);
    return ok({
      review,
      canReview: can.ok,
      blocked: can.ok ? null : can.code,
      demo: isDemoBooking(booking),
      optedOut: requests.some((r) => r.kind === "OPT_OUT"),
      emailReady: emailConfigured(),
      lastSentAt: requests.find((r) => r.status === "SENT")?.sentAt?.toISOString() ?? null,
      lastFailed: requests.find((r) => r.kind !== "OPT_OUT")?.status === "FAILED",
      url: can.ok ? reviewUrl(booking.bookingNumber) : null,
    });
  } catch (e) {
    console.error("[admin/booking review GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load the review details"));
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  const action = ((await req.json().catch(() => null)) as { action?: unknown } | null)?.action;
  try {
    const booking = await findReviewBooking(prisma, (await params).bookingNumber);
    if (!booking) return notFound("Booking not found");
    const dedupeKey = optOutKey(booking.id);
    if (action === "optout") {
      await prisma.reviewRequest.upsert({
        where: { dedupeKey },
        create: { dedupeKey, bookingId: booking.id, kind: "OPT_OUT", status: "SKIPPED" },
        update: {},
      });
      return ok({ optedOut: true });
    }
    if (action === "optin") {
      await prisma.reviewRequest.deleteMany({ where: { dedupeKey } });
      return ok({ optedOut: false });
    }
    if (action !== "send") return err("Unknown action", 400);

    const key = readIdempotencyKey(req.headers);
    if (!key || key.length > 128) return err("Idempotency-Key header is required for this action", 400);
    const can = reviewEligibility(booking);
    if (!can.ok) return err(can.code === "NOT_ENDED" ? "This trip isn't over yet." : "Only a confirmed or completed booking can be reviewed.", 409, can.code);
    if (await prisma.review.findUnique({ where: { bookingId: booking.id }, select: { id: true } })) {
      return err("This guest has already written a review.", 409, "REVIEWED");
    }
    if (!emailConfigured()) return err("Site email isn't set up yet. Copy the link and send it yourself.", 409, "NO_EMAIL");
    const result = await sendReviewLinkNow(prisma, booking, key);
    if (result === "failed") return err("The email didn't go out. Try again, or copy the link.", 502, "EMAIL_FAILED");
    return ok({ sent: true });
  } catch (e) {
    console.error("[admin/booking review POST]", e);
    return serverError(publicErrorMessage(e, "That didn't go through"));
  }
}
