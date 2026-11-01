/**
 * POST /api/scouts/referrals/track
 *
 * Public endpoint — records a click on a Scout referral link.
 * Called by the landing page when someone visits /r/[code].
 *
 * Body: { code: string }
 * Returns: { valid: boolean; unlockPayload?: unknown }
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const code = body?.code?.trim();
    if (!code) return err("code is required");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const link = await prisma.referralLink.findUnique({
      where: { code },
      select: { id: true, scoutId: true, unlockPayload: true },
    });

    if (!link) return ok({ valid: false });

    // Increment click counter (fire-and-forget — we don't block the response on this)
    prisma.referralLink
      .update({
        where: { id: link.id },
        data: { clicks: { increment: 1 } },
      })
      .then(() => {
        // Also increment scout aggregate counter
        return prisma.scout.update({
          where: { id: link.scoutId },
          data: { totalReferrals: { increment: 1 } },
        });
      })
      .catch((e: unknown) => console.warn("[referrals/track] Counter update failed:", e));

    return ok({
      valid: true,
      unlockPayload: link.unlockPayload ?? null,
    });
  } catch (e) {
    console.error("[scouts/referrals/track]", e);
    return serverError();
  }
}
