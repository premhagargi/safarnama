/**
 * GET /api/scouts/[code]/unlock
 *
 * Public endpoint — returns what a referral code unlocks for the referred person.
 * Shown on the landing page when someone arrives via /r/[code].
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, notFound, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const link = await prisma.referralLink.findUnique({
      where: { code },
      select: {
        code: true,
        unlockPayload: true,
        scout: {
          select: {
            user: { select: { name: true } },
          },
        },
      },
    });

    if (!link) return notFound("Referral code not found");

    return ok({
      code: link.code,
      referredBy: link.scout.user.name ?? "A ONE-X-DESTINY Scout",
      unlockPayload: link.unlockPayload ?? null,
    });
  } catch (e) {
    console.error("[scouts/[code]/unlock]", e);
    return serverError();
  }
}
