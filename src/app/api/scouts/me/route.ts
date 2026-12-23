/**
 * GET /api/scouts/me
 *
 * Returns the authenticated Scout's own profile:
 *   - personal info
 *   - referral link + click count
 *   - reward summary
 *   - referral conversion stats
 *
 * Requires SCOUT role (or admin for impersonation).
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAdminAuthFromRequest, getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, notFound, serverError } from "@/lib/api";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req) ?? getAdminAuthFromRequest(req);
    if (!auth) return unauthorized();

    const isAdmin = auth.role === "ADMIN" || auth.role === "SUPER_ADMIN";
    if (auth.role !== "SCOUT" && !isAdmin) {
      return forbidden("Scout profile not available for this role");
    }

    const scoutId = auth.scoutId;
    if (!scoutId) return forbidden("No Scout profile linked to this account");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const scout = await prisma.scout.findUnique({
      where: { id: scoutId },
      include: {
        user: { select: { email: true, name: true, phone: true, createdAt: true } },
        onboarding: { select: { submittedAt: true } },
        referralLink: {
          select: {
            code: true,
            clicks: true,
            unlockPayload: true,
            createdAt: true,
          },
        },
        rewards: {
          select: { id: true, data: true, status: true, awardedAt: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!scout) return notFound("Scout profile not found");

    return ok({
      id: scout.id,
      cohort: scout.cohort,
      onboardedAt: scout.onboardedAt?.toISOString() ?? null,
      onboarding: scout.onboarding
        ? { submitted: true, submittedAt: scout.onboarding.submittedAt }
        : { submitted: false },
      user: scout.user,
      referral: scout.referralLink
        ? {
            code: scout.referralLink.code,
            link: `${SITE.url}/r/${scout.referralLink.code}`,
            clicks: scout.referralLink.clicks,
            conversions: scout.totalConverted,
            unlockPayload: scout.referralLink.unlockPayload,
          }
        : null,
      stats: {
        totalReferrals: scout.totalReferrals,
        totalConverted: scout.totalConverted,
      },
      rewards: scout.rewards,
    });
  } catch (e) {
    console.error("[scouts/me]", e);
    return serverError();
  }
}
