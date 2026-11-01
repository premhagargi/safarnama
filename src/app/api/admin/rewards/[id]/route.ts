/**
 * PATCH /api/admin/rewards/[id]
 *
 * Update reward lifecycle status.
 * Body: { status: "APPROVED" | "PAID" | "CANCELLED" }
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, forbidden, serverError } from "@/lib/api";
import type { RewardStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const body = await req.json().catch(() => null);
    const validStatuses: RewardStatus[] = ["PENDING", "APPROVED", "PAID", "CANCELLED"];
    if (!body?.status || !validStatuses.includes(body.status)) {
      return err(`status must be one of: ${validStatuses.join(", ")}`);
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const existing = await prisma.scoutReward.findUnique({
      where: { id },
    });
    if (!existing) return notFound("Reward not found");

    const now = new Date();
    const updated = await prisma.scoutReward.update({
      where: { id },
      data: {
        status: body.status,
        ...(body.status === "PAID" && !existing.awardedAt ? { awardedAt: now } : {}),
      },
    });

    return ok({
      rewardId: updated.id,
      status: updated.status,
      awardedAt: updated.awardedAt?.toISOString() ?? null,
    });
  } catch (e) {
    console.error("[admin/rewards/[id] PATCH]", e);
    return serverError();
  }
}
