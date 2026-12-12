/**
 * PATCH  /api/admin/subscribers/[id]   { status: "UNSUBSCRIBED" }
 *                                      { status: "SUBSCRIBED", consentNote }  only for someone who
 *                                      unsubscribed and has asked to come back.
 * DELETE /api/admin/subscribers/[id]   Erase them. Past send rows keep no address.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  try {
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as { status?: unknown; consentNote?: unknown } | null;
    const sub = await prisma.emailSubscriber.findUnique({ where: { id } });
    if (!sub) return notFound("Subscriber not found");

    if (body?.status === "UNSUBSCRIBED") {
      if (sub.status !== "SUBSCRIBED") return ok({ status: sub.status });
      await prisma.emailSubscriber.update({ where: { id }, data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() } });
      return ok({ status: "UNSUBSCRIBED" });
    }
    if (body?.status === "SUBSCRIBED") {
      if (sub.status === "SUBSCRIBED") return ok({ status: sub.status });
      if (sub.status !== "UNSUBSCRIBED") {
        return err("Their address bounced or they reported us as spam, so they can't be added back", 409, "SUPPRESSED");
      }
      const note = typeof body.consentNote === "string" ? body.consentNote.trim().slice(0, 200) : "";
      if (!note) return err("Say how they asked to come back", 400);
      await prisma.emailSubscriber.update({
        where: { id },
        data: { status: "SUBSCRIBED", unsubscribedAt: null, consentAt: new Date(), consentNote: `${note} (added back by ${admin.email})` },
      });
      return ok({ status: "SUBSCRIBED" });
    }
    return err("status must be SUBSCRIBED or UNSUBSCRIBED", 400);
  } catch (e) {
    console.error("[admin/subscribers/:id PATCH]", e);
    return serverError(publicErrorMessage(e, "Couldn't update the subscriber"));
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const { id } = await params;
    const sub = await prisma.emailSubscriber.findUnique({ where: { id }, select: { id: true } });
    if (!sub) return ok({ deleted: true });
    await prisma.$transaction([
      prisma.newsletterSend.updateMany({ where: { subscriberId: id }, data: { email: "erased", subscriberId: null } }),
      prisma.emailSubscriber.delete({ where: { id } }),
    ]);
    return ok({ deleted: true });
  } catch (e) {
    console.error("[admin/subscribers/:id DELETE]", e);
    return serverError(publicErrorMessage(e, "Couldn't erase the subscriber"));
  }
}
