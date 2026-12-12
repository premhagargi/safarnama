/** POST /api/admin/itineraries/:id/archive   Body { archived: boolean }. Restoring puts it back where it was. */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { toDetail } from "@/lib/itinerary/server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { archived?: unknown } | null;
  if (typeof body?.archived !== "boolean") return err("Say whether to archive or restore", 400);
  try {
    const row = await prisma.itinerary.findUnique({ where: { id } });
    if (!row) return notFound("Itinerary");
    // Already where the caller wants it: answer as if it just happened.
    if (body.archived === (row.status === "ARCHIVED")) return ok({ itinerary: toDetail(row) });
    const data = body.archived
      ? { status: "ARCHIVED" as const, archivedFrom: row.status, archivedAt: new Date() }
      : { status: row.archivedFrom ?? ("DRAFT" as const), archivedFrom: null, archivedAt: null };
    await prisma.itinerary.updateMany({
      where: { id, status: row.status },
      data: { ...data, version: { increment: 1 }, updatedById: admin.id },
    });
    return ok({ itinerary: toDetail(await prisma.itinerary.findUniqueOrThrow({ where: { id } })) });
  } catch (e) {
    console.error("[admin/itineraries/:id/archive]", e);
    return serverError(publicErrorMessage(e, "Couldn't update the itinerary"));
  }
}
