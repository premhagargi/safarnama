/**
 * GET  /api/scouts/referrals  — authenticated Scout: own referrals
 * POST /api/scouts/referrals/track — public: record a referral link click
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const isAdmin = auth.role === "ADMIN" || auth.role === "SUPER_ADMIN";
    if (auth.role !== "SCOUT" && !isAdmin) return forbidden();

    const scoutId = auth.scoutId;
    if (!scoutId) return forbidden("No Scout profile");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const referralLink = await prisma.referralLink.findUnique({
      where: { scoutId },
      select: { code: true, clicks: true },
    });

    if (!referralLink) return ok({ code: null, clicks: 0, conversions: [] });

    // Explorer submissions that came via this referral code
    const conversions = await prisma.explorerSubmission.findMany({
      where: { referralCode: referralLink.code },
      select: {
        id: true,
        fullName: true,
        createdAt: true,
        revealedDestination: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return ok({
      code: referralLink.code,
      clicks: referralLink.clicks,
      conversions,
      totalConversions: conversions.length,
    });
  } catch (e) {
    console.error("[scouts/referrals GET]", e);
    return serverError();
  }
}
