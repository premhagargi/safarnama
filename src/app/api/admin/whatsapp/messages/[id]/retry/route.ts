/**
 * POST /api/admin/whatsapp/messages/[id]/retry   Send a failed message again.
 * Needs an Idempotency-Key, so a double click sends once.
 */
import { NextRequest } from "next/server";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { retryMessage } from "@/lib/whatsapp/outbox";
import { toMessageView } from "@/lib/whatsapp/view";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;

  return withIdempotency(
    { prisma, scope: `admin.whatsapp.retry:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body: { id }, required: true },
    async () => {
      try {
        const row = await prisma.whatsAppMessage.findUnique({ where: { id } });
        if (!row) return notFound("Message not found");
        if (row.kind === "TEST") return err("Send a new test message from Settings instead.", 400);
        if (row.status !== "FAILED") return err("Only a failed message can be sent again.", 409, "NOT_FAILED");
        const after = await retryMessage(prisma, id);
        if (!after) return notFound("Message not found");
        return ok({ message: toMessageView(after) });
      } catch (e) {
        console.error("[admin/whatsapp/retry]", e);
        return serverError(publicErrorMessage(e, "Couldn't send it again. Nothing was sent."));
      }
    }
  );
}
