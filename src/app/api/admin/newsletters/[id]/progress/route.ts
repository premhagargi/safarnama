/**
 * POST /api/admin/newsletters/[id]/progress   Send the next batches of a running campaign and
 * return where it stands. Safe to call repeatedly; does nothing once it's sent.
 */
import { NextRequest } from "next/server";
import { ok, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { processQueue, queueProgress } from "@/lib/newsletter/dispatch";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const { id } = await params;
    const n = await prisma.newsletter.findUnique({ where: { id }, select: { status: true } });
    if (!n) return notFound("Newsletter not found");
    const progress = n.status === "SENDING" ? await processQueue(prisma, id, 6000) : await queueProgress(prisma, id);
    return ok({ progress });
  } catch (e) {
    console.error("[admin/newsletters/:id/progress]", e);
    return serverError(publicErrorMessage(e, "Couldn't check the send"));
  }
}
