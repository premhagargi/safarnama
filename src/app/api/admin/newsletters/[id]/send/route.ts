/**
 * POST /api/admin/newsletters/[id]/send   Send now to the chosen audience.
 * Idempotency-Key required; the status change underneath also refuses a second start.
 * Sends the first batches straight away; /progress keeps it moving.
 */
import { NextRequest } from "next/server";
import { ok, err, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { processQueue, startCampaign } from "@/lib/newsletter/dispatch";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const CODE_STATUS = { NOT_FOUND: 404, NOT_READY: 422, WRONG_STATUS: 409, NO_AUDIENCE: 422 } as const;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req, { sensitive: true });
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  return withIdempotency(
    { prisma, scope: `admin.newsletter.send:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body: { id }, required: true },
    async () => {
      try {
        const started = await startCampaign(prisma, id);
        if (!started.ok) {
          const detail = started.issues?.length ? `: ${started.issues[0].message}` : "";
          return err(`${started.message}${detail}`, CODE_STATUS[started.code], started.code);
        }
        const progress = await processQueue(prisma, id, 6000);
        return ok({ recipients: started.recipients, progress });
      } catch (e) {
        console.error("[admin/newsletters/:id/send]", e);
        return serverError(publicErrorMessage(e, "Couldn't start the send"));
      }
    }
  );
}
