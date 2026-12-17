/** PATCH /api/admin/links/[id]   { name?, archived? }. The address and tags never change, so reports stay true. */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { name?: unknown; archived?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : undefined;
  if (name === "") return err("Give the link a name", 400);
  if (name === undefined && typeof body?.archived !== "boolean") return err("Nothing to change", 400);
  try {
    const res = await prisma.campaignLink.updateMany({
      where: { id },
      data: {
        ...(name ? { name } : {}),
        ...(typeof body?.archived === "boolean" ? { archivedAt: body.archived ? new Date() : null } : {}),
      },
    });
    return res.count ? ok({ id }) : notFound("Link not found");
  } catch (e) {
    console.error("[admin/links PATCH]", e);
    return serverError(publicErrorMessage(e, "Couldn't change the link"));
  }
}
