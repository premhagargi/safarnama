/**
 * POST /api/admin/newsletters/[id]/archive   { archived: boolean }
 * Archive a draft or a sent newsletter; unarchive puts it back where it was.
 * Repeating the same request is harmless.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { toDetail } from "@/lib/newsletter/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  try {
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as { archived?: unknown } | null;
    if (typeof body?.archived !== "boolean") return err("archived must be true or false", 400);
    const n = await prisma.newsletter.findUnique({ where: { id } });
    if (!n) return notFound("Newsletter not found");

    if (body.archived) {
      if (n.status === "ARCHIVED") return ok({ newsletter: toDetail(n) });
      if (n.status !== "DRAFT" && n.status !== "SENT") {
        return err(
          n.status === "SCHEDULED" ? "Cancel the schedule before archiving" : "Wait for the send to finish before archiving",
          409,
          "WRONG_STATUS"
        );
      }
      await prisma.newsletter.updateMany({
        where: { id, status: n.status },
        data: { status: "ARCHIVED", archivedFrom: n.status, archivedAt: new Date(), updatedById: admin.id },
      });
    } else {
      if (n.status !== "ARCHIVED") return ok({ newsletter: toDetail(n) });
      await prisma.newsletter.updateMany({
        where: { id, status: "ARCHIVED" },
        data: { status: n.archivedFrom === "SENT" ? "SENT" : "DRAFT", archivedFrom: null, archivedAt: null, updatedById: admin.id },
      });
    }
    const fresh = await prisma.newsletter.findUniqueOrThrow({ where: { id } });
    return ok({ newsletter: toDetail(fresh) });
  } catch (e) {
    console.error("[admin/newsletters/:id/archive]", e);
    return serverError(publicErrorMessage(e, "Couldn't change the archive"));
  }
}
