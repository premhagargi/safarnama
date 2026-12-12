/** POST /api/admin/newsletters/[id]/duplicate   Copy any newsletter into a new draft. Idempotency-Key required. */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ok, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { LIMITS, newBlockId, parseBlocks } from "@/lib/newsletter/blocks";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  return withIdempotency(
    { prisma, scope: `admin.newsletter.duplicate:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body: { id }, required: true },
    async () => {
      try {
        const src = await prisma.newsletter.findUnique({ where: { id } });
        if (!src) return notFound("Newsletter not found");
        const blocks = parseBlocks(src.blocks).blocks.map((b) => ({ ...b, id: newBlockId() }));
        const copy = await prisma.newsletter.create({
          data: {
            name: `Copy of ${src.name}`.slice(0, LIMITS.name),
            subject: src.subject,
            preheader: src.preheader,
            audience: src.audience,
            blocks: blocks as unknown as Prisma.InputJsonValue,
            createdById: admin.id,
            updatedById: admin.id,
          },
          select: { id: true },
        });
        return ok({ id: copy.id }, 201);
      } catch (e) {
        console.error("[admin/newsletters/:id/duplicate]", e);
        return serverError(publicErrorMessage(e, "Couldn't duplicate"));
      }
    }
  );
}
