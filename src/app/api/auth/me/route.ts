/**
 * GET /api/auth/me
 * Returns current authenticated user profile.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest, isTeamRole } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const user = await prisma.user.findUnique({
      where: { id: auth.sub },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        originCity: true,
        travelStyle: true,
        companyName: true,
        gstin: true,
        createdAt: true,
        scout: {
          select: {
            id: true,
            cohort: true,
            onboardedAt: true,
            totalReferrals: true,
            totalConverted: true,
            referralLink: { select: { code: true, clicks: true } },
          },
        },
      },
    });

    if (!user) return unauthorized("User not found");
    // A team account never has a customer session, even if its role changed after sign-in.
    if (isTeamRole(user.role)) return unauthorized();

    return ok(user);
  } catch (e) {
    console.error("[auth/me]", e);
    return serverError();
  }
}
