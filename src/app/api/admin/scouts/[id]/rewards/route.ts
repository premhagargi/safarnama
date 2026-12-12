/**
 * POST /api/admin/scouts/[id]/rewards
 *
 * Grant a flexible reward to a Scout.
 * Body: {
 *   data: {
 *     type: "CASH" | "TRIP_CREDIT" | "STIPEND" | "MERCH" | "EXPERIENCE",
 *     amount?: number,
 *     currency?: "INR",
 *     title: string,
 *     notes?: string,
 *     milestone?: string
 *   },
 *   status?: "PENDING" | "APPROVED" | "PAID"
 * }
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, err, notFound, serverError } from "@/lib/api";
import type { Prisma, RewardStatus } from "@prisma/client";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";

const REWARD_TYPES = [
  "POINTS",
  "CASH",
  "TRIP_CREDIT",
  "STIPEND",
  "MERCH",
  "EXPERIENCE",
] as const;

/** Checks a reward before it is stored, so a typo can't grant a huge or negative amount. */
function checkReward(d: Record<string, unknown>): string | null {
  if (
    typeof d.type !== "string" ||
    !(REWARD_TYPES as readonly string[]).includes(d.type)
  )
    return "Choose a reward type";
  if (
    d.title !== undefined &&
    d.title !== null &&
    (typeof d.title !== "string" ||
      d.title.trim().length < 2 ||
      d.title.length > 120)
  )
    return "Give the reward a title of 2 to 120 characters";
  if (d.amount !== undefined && d.amount !== null) {
    const a = Number(d.amount);
    if (!Number.isFinite(a) || a <= 0 || a > 1_000_000)
      return "Amount must be above zero and at most 10,00,000";
    if (d.type === "POINTS" && !Number.isInteger(a))
      return "Points must be a whole number";
  } else if (d.type === "POINTS" || d.type === "CASH") {
    return "Enter an amount";
  }
  if (
    d.notes !== undefined &&
    d.notes !== null &&
    (typeof d.notes !== "string" || d.notes.length > 500)
  )
    return "Keep the notes under 500 characters";
  return null;
}

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: scoutId } = await params;
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return err("Request body required");
    }

    let rewardData: Record<string, unknown> | null = null;
    if (body.data && typeof body.data === "object") {
      rewardData = body.data;
    } else if (body.points !== undefined || body.reason !== undefined) {
      rewardData = {
        type: "POINTS",
        amount:
          typeof body.points === "number"
            ? body.points
            : Number(body.points) || 0,
        title:
          typeof body.reason === "string" && body.reason.trim()
            ? body.reason.trim()
            : "Bonus Points",
        notes: typeof body.reason === "string" ? body.reason : undefined,
      };
    } else if (body.type || body.title) {
      rewardData = {
        type: body.type || "CASH",
        title: body.title || "Reward",
        amount: body.amount !== undefined ? Number(body.amount) : undefined,
        notes: body.notes,
        milestone: body.milestone,
      };
    }

    if (!rewardData) {
      return err("data object or points/reason is required");
    }

    const invalid = checkReward(rewardData);
    if (invalid) return err(invalid, 422, "INVALID_REWARD");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");
    const admin = guard.admin;
    const data = rewardData;

    // A retried or double-clicked award must not grant twice.
    return withIdempotency(
      {
        prisma,
        scope: `admin.scout.reward:${scoutId}`,
        key: readIdempotencyKey(req.headers),
        userId: admin.id,
        body,
        required: true,
      },
      async () => {
        const scout = await prisma.scout.findUnique({
          where: { id: scoutId },
          include: { user: { select: { name: true, email: true } } },
        });

        if (!scout) return notFound("Scout not found");

        const status: RewardStatus =
          body.status && ["PENDING", "APPROVED", "PAID"].includes(body.status)
            ? body.status
            : body.points !== undefined
              ? "APPROVED"
              : "PENDING";

        const reward = await prisma.scoutReward.create({
          data: {
            scoutId: scout.id,
            data: data as Prisma.InputJsonValue,
            status,
            awardedAt:
              status === "PAID" || status === "APPROVED" ? new Date() : null,
          },
        });

        return ok(
          {
            rewardId: reward.id,
            scoutName: scout.user.name,
            scoutEmail: scout.user.email,
            status: reward.status,
            data: reward.data,
            awardedAt: reward.awardedAt?.toISOString() ?? null,
          },
          201,
        );
      },
    );
  } catch (e) {
    console.error("[admin/scouts/[id]/rewards POST]", e);
    return serverError();
  }
}
