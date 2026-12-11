/**
 * PATCH /api/admin/scouts/[id]
 *
 * Updates basic Scout profile fields (name, cohort). Requires ADMIN or SUPER_ADMIN.
 * No destructive delete is provided — referral & booking history must be preserved.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function PATCH(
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

    const name = typeof body.name === "string" ? body.name.trim() : undefined;
    const cohort = typeof body.cohort === "string" ? body.cohort.trim() : undefined;

    if (name === undefined && cohort === undefined) {
      return err("At least one of name or cohort is required");
    }
    if (name !== undefined && name.length === 0) {
      return err("Name cannot be empty");
    }
    if (cohort !== undefined && cohort.length === 0) {
      return err("Cohort cannot be empty");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const existing = await prisma.scout.findUnique({
      where: { id: scoutId },
      select: { id: true, userId: true, cohort: true, user: { select: { name: true } } },
    });

    if (!existing) return notFound("Scout not found");

    const updated = await prisma.$transaction(async (tx) => {
      let nextName = existing.user.name;
      if (name !== undefined) {
        const u = await tx.user.update({
          where: { id: existing.userId },
          data: { name },
          select: { name: true },
        });
        nextName = u.name;
      }

      let nextCohort = existing.cohort;
      if (cohort !== undefined) {
        const s = await tx.scout.update({
          where: { id: scoutId },
          data: { cohort },
          select: { cohort: true },
        });
        nextCohort = s.cohort;
      }

      return { id: scoutId, name: nextName, cohort: nextCohort };
    });

    return ok(updated);
  } catch (e) {
    console.error("[admin/scouts/[id] PATCH]", e);
    return serverError();
  }
}
