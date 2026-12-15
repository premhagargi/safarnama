/**
 * POST /api/scouts/onboard
 *
 * Submit the onboarding questionnaire for an authenticated Scout.
 * Can only be submitted once. Requires SCOUT role.
 *
 * Body: { answers: Record<string, unknown> }
 * The `answers` shape is intentionally flexible (JSONB) — the question set evolves.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAdminAuthFromRequest, getAuthFromRequest } from "@/lib/auth";
import { ok, err, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req) ?? getAdminAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "SCOUT" && auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") {
      return forbidden("Only Scouts can submit onboarding");
    }

    const body = await req.json().catch(() => null);
    if (!body?.answers || typeof body.answers !== "object") {
      return err("answers (object) is required");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const scoutId = auth.scoutId;
    if (!scoutId) return forbidden("No Scout profile found for this user");

    // Check if already onboarded
    const existing = await prisma.scoutOnboarding.findUnique({
      where: { scoutId },
    });
    if (existing) {
      return err("Onboarding already submitted", 409, "ALREADY_ONBOARDED");
    }

    const [onboarding] = await prisma.$transaction([
      prisma.scoutOnboarding.create({
        data: { scoutId, answers: body.answers },
      }),
      prisma.scout.update({
        where: { id: scoutId },
        data: { onboardedAt: new Date() },
      }),
    ]);

    return ok({ submitted: true, submittedAt: onboarding.submittedAt }, 201);
  } catch (e) {
    console.error("[scouts/onboard]", e);
    return serverError();
  }
}
