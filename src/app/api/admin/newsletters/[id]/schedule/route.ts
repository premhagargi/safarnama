/**
 * POST /api/admin/newsletters/[id]/schedule   { scheduledAt: ISO string | null }
 * A time schedules the send (it must be ready and have readers); null cancels
 * the schedule and returns it to draft. Idempotency-Key required.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { toDetail } from "@/lib/newsletter/admin";
import { checkReadiness } from "@/lib/newsletter/dispatch";
import { audienceWhere, isAudienceKey } from "@/lib/newsletter/audience";

export const dynamic = "force-dynamic";

const MIN_LEAD_MS = 2 * 60 * 1000;
const MAX_LEAD_MS = 365 * 24 * 60 * 60 * 1000;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { scheduledAt?: unknown } | null;
  if (!body || !("scheduledAt" in body)) return err("scheduledAt is required (a time, or null to cancel)", 400);

  return withIdempotency(
    { prisma, scope: `admin.newsletter.schedule:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body, required: true },
    async () => {
      try {
        const n = await prisma.newsletter.findUnique({ where: { id } });
        if (!n) return notFound("Newsletter not found");

        if (body.scheduledAt === null) {
          if (n.status === "DRAFT") return ok({ newsletter: toDetail(n) });
          const res = await prisma.newsletter.updateMany({
            where: { id, status: "SCHEDULED" },
            data: { status: "DRAFT", scheduledAt: null, version: { increment: 1 }, updatedById: admin.id },
          });
          if (res.count === 0) return err("It has already started sending", 409, "WRONG_STATUS");
          return ok({ newsletter: toDetail(await prisma.newsletter.findUniqueOrThrow({ where: { id } })) });
        }

        if (typeof body.scheduledAt !== "string") return err("scheduledAt must be an ISO date", 400);
        const at = new Date(body.scheduledAt);
        if (Number.isNaN(at.getTime())) return err("scheduledAt must be an ISO date", 400);
        const lead = at.getTime() - Date.now();
        if (lead < MIN_LEAD_MS) return err("Pick a time at least two minutes from now, or send now", 422, "TOO_SOON");
        if (lead > MAX_LEAD_MS) return err("Pick a time within the next year", 422);
        if (n.status !== "DRAFT" && n.status !== "SCHEDULED") return err("Only drafts can be scheduled", 409, "WRONG_STATUS");

        const { issues } = checkReadiness(n);
        if (issues.length) return err(`Finish the newsletter first: ${issues[0].message}`, 422, "NOT_READY");
        const readers = await prisma.emailSubscriber.count({ where: await audienceWhere(prisma, isAudienceKey(n.audience) ? n.audience : "all") });
        if (readers === 0) return err("Nobody in this audience is subscribed yet", 422, "NO_AUDIENCE");

        const res = await prisma.newsletter.updateMany({
          where: { id, status: { in: ["DRAFT", "SCHEDULED"] } },
          data: { status: "SCHEDULED", scheduledAt: at, version: { increment: 1 }, updatedById: admin.id },
        });
        if (res.count === 0) return err("It changed while you were scheduling. Reload and try again.", 409, "WRONG_STATUS");
        return ok({ newsletter: toDetail(await prisma.newsletter.findUniqueOrThrow({ where: { id } })) });
      } catch (e) {
        console.error("[admin/newsletters/:id/schedule]", e);
        return serverError(publicErrorMessage(e, "Couldn't schedule"));
      }
    }
  );
}
