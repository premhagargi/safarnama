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
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, forbidden, serverError } from "@/lib/api";
import type { RewardStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: scoutId } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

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
        amount: typeof body.points === "number" ? body.points : Number(body.points) || 0,
        title: typeof body.reason === "string" && body.reason.trim() ? body.reason.trim() : "Bonus Points",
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

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const scout = await prisma.scout.findUnique({
      where: { id: scoutId },
      include: { user: { select: { name: true, email: true } } },
    });

    if (!scout) return notFound("Scout not found");

    const status: RewardStatus = body.status && ["PENDING", "APPROVED", "PAID"].includes(body.status)
      ? body.status
      : (body.points !== undefined ? "APPROVED" : "PENDING");

    const reward = await prisma.scoutReward.create({
      data: {
        scoutId: scout.id,
        data: rewardData as any,
        status,
        awardedAt: status === "PAID" || status === "APPROVED" ? new Date() : null,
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
      201
    );
  } catch (e) {
    console.error("[admin/scouts/[id]/rewards POST]", e);
    return serverError();
  }
}
