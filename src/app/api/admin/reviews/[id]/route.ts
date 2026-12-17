/**
 * PATCH /api/admin/reviews/<id>
 *   { action: "approve" | "reject" | "reply", seen: <updatedAt>, reason?, reply? }
 * `seen` is the version on the team member's screen. If the guest has edited the
 * review since, the answer is 409, so nobody approves words they haven't read.
 */
import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { allTrips, tripPath } from "@/data/queries";
import { findReviewBooking, isDemoBooking } from "@/lib/reviews/eligibility";
import { REJECT_REASONS, REPLY_MAX } from "@/lib/reviews/rules";

export const dynamic = "force-dynamic";

function refreshTripPage(tripSlug: string) {
  const trip = allTrips().find((t) => t.slug === tripSlug);
  if (!trip) return;
  try {
    revalidatePath(tripPath(trip));
  } catch {
    /* outside a request (tests); the page also refreshes itself hourly */
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  const input = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const seen = new Date(typeof input?.seen === "string" ? input.seen : "");
  if (Number.isNaN(seen.getTime())) return err("Reload the review and try again", 400);
  try {
    const review = await prisma.review.findUnique({ where: { id } });
    if (!review) return notFound("Review not found");
    const now = new Date();
    let data: Prisma.ReviewUpdateManyMutationInput;

    if (input?.action === "approve") {
      if (!review.publishConsent) return err("This guest didn't agree to publishing, so it stays private.", 409, "NO_CONSENT");
      const booking = await findReviewBooking(prisma, review.bookingNumber);
      if (!booking || isDemoBooking(booking)) {
        return err("This booking was made in demo mode, so its review can't go on the site.", 409, "DEMO_BOOKING");
      }
      data = { status: "APPROVED", rejectReason: null, moderatedAt: now, moderatedById: admin.id };
    } else if (input?.action === "reject") {
      const reason = REJECT_REASONS.find((r) => r.value === input.reason)?.value;
      if (!reason) return err("Choose why this can't be published. A low rating isn't a reason.", 400, "REASON_REQUIRED");
      data = { status: "REJECTED", rejectReason: reason, moderatedAt: now, moderatedById: admin.id };
    } else if (input?.action === "reply") {
      const reply = typeof input.reply === "string" ? input.reply.trim() : "";
      if (reply.length > REPLY_MAX) return err(`Keep the reply under ${REPLY_MAX} characters`, 400);
      data = { reply: reply || null, repliedAt: reply ? now : null };
    } else {
      return err("Unknown action", 400);
    }

    const res = await prisma.review.updateMany({ where: { id, updatedAt: seen }, data });
    if (!res.count) return err("The review changed since you opened it. Read it again before deciding.", 409, "CHANGED");
    refreshTripPage(review.tripSlug);
    return ok({ id });
  } catch (e) {
    console.error("[admin/reviews PATCH]", e);
    return serverError(publicErrorMessage(e, "Couldn't save that"));
  }
}
