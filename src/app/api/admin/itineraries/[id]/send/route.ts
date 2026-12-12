/**
 * POST /api/admin/itineraries/:id/send   Share the itinerary with the guest.
 * Body: { notify?: boolean }. With notify, the guest is emailed the link
 * (when email is set up). Sending again after edits keeps the same link.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { emailConfigured, sendItineraryEmail } from "@/lib/email";
import type { Prisma } from "@prisma/client";
import { contentOf, itinerarySharePath, toDetail } from "@/lib/itinerary/server";
import type { ItineraryStatus } from "@/lib/itinerary/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
// A declined or accepted plan is reworked as a copy, so its answer stays on record.
const SENDABLE: ItineraryStatus[] = ["DRAFT", "SENT", "CHANGES_REQUESTED"];

export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  const body = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const notify = body.notify === true;

  return withIdempotency(
    { prisma, scope: `admin.itinerary.send:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body, required: true },
    async () => {
      try {
        const row = await prisma.itinerary.findUnique({ where: { id } });
        if (!row) return notFound("Itinerary");
        const detail = toDetail(row);
        if (detail.issues.length) return err(detail.issues[0].message, 422, "NOT_READY");
        if (!SENDABLE.includes(row.status)) {
          const why =
            row.status === "ACCEPTED" ? "The guest has already accepted this itinerary." : row.status === "DECLINED" ? "The guest declined this itinerary. Make a copy to send a new version." : "Restore this itinerary before sending it.";
          return err(why, 409, "NOT_SENDABLE");
        }
        const now = new Date();
        const moved = await prisma.itinerary.updateMany({
          where: { id, status: row.status },
          data: { status: "SENT", sentAt: now, published: contentOf(row) as unknown as Prisma.InputJsonValue, respondedAt: null, version: { increment: 1 }, updatedById: admin.id },
        });
        if (moved.count === 0) return err("This itinerary changed while you were sending it. Reload and try again.", 409, "VERSION_CONFLICT");

        const sharePath = itinerarySharePath(row.reference, row.shareToken);
        let emailed = false;
        if (notify) {
          emailed = await sendItineraryEmail({
            to: row.customerEmail,
            name: row.customerName,
            reference: row.reference,
            title: row.title,
            sharePath,
            startDate: row.startDate,
            validUntil: row.validUntil,
          });
        }
        const fresh = await prisma.itinerary.findUniqueOrThrow({ where: { id } });
        return ok({ itinerary: toDetail(fresh), sharePath, emailed, emailConfigured: emailConfigured() });
      } catch (e) {
        console.error("[admin/itineraries/:id/send]", e);
        return serverError(publicErrorMessage(e, "Couldn't send the itinerary"));
      }
    }
  );
}
