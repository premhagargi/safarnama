/**
 * PATCH /api/admin/rewards/[id]
 *
 * Update reward lifecycle status.
 * Body: { status: "APPROVED" | "PAID" | "CANCELLED" }
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, err, notFound, serverError } from "@/lib/api";
import type { RewardStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

/** Paid is final: money has left. Cancelled can be reopened as pending. */
const REWARD_TRANSITIONS: Record<RewardStatus, RewardStatus[]> = {
  PENDING: ["APPROVED", "PAID", "CANCELLED"],
  APPROVED: ["PAID", "CANCELLED", "PENDING"],
  PAID: [],
  CANCELLED: ["PENDING"],
};

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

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

    // Same status again (a double click or a retry) is a no-op, not an error.
    if (existing.status === body.status) {
      return ok({ rewardId: existing.id, status: existing.status, awardedAt: existing.awardedAt?.toISOString() ?? null });
    }
    if (!REWARD_TRANSITIONS[existing.status].includes(body.status)) {
      return err(
        existing.status === "PAID"
          ? "This reward is already paid and can't be changed."
          : `A ${existing.status.toLowerCase()} reward can't move to ${String(body.status).toLowerCase()}.`,
        409,
        "INVALID_TRANSITION"
      );
    }

    const now = new Date();
    // Only move it if nobody else changed it since we read it.
    const moved = await prisma.scoutReward.updateMany({
      where: { id, status: existing.status },
      data: {
        status: body.status,
        ...(body.status === "PAID" && !existing.awardedAt ? { awardedAt: now } : {}),
      },
    });
    if (moved.count !== 1) return err("Someone else just changed this reward. Reload and try again.", 409, "CONFLICT");
    const updated = (await prisma.scoutReward.findUnique({ where: { id } }))!;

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
