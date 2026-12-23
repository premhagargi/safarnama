/** PATCH /api/admin/documents/:id   Mark one checked, or send it back with a reason. */
import { NextRequest } from "next/server";
import { publicErrorMessage, requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { logAccess } from "@/lib/documents/service";
import { afterResponse } from "@/lib/whatsapp/outbox";
import { emailSentBack } from "@/lib/mail/journey";
import { pushSentBack } from "@/lib/push/events";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { prisma, admin } = guard;
    const body = (await req.json().catch(() => ({}))) as { action?: unknown; note?: unknown };
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 200) : "";
    if (body.action !== "check" && body.action !== "reject") return err("Unknown action.", 400);
    if (body.action === "reject" && !note) return err("Say what's wrong, so the guest can fix it.", 400);

    const doc = await prisma.travellerDocument.findUnique({ where: { id: (await params).id } });
    if (!doc || doc.purgedAt) return notFound("Document");
    const status = body.action === "check" ? "CHECKED" : "REJECTED";
    await prisma.travellerDocument.update({ where: { id: doc.id }, data: { status, note: status === "REJECTED" ? note : null } });
    await logAccess(prisma, { action: status === "CHECKED" ? "CHECK" : "REJECT", bookingId: doc.bookingId, documentId: doc.id, adminId: admin.id, adminEmail: admin.email });
    if (status === "REJECTED") {
      afterResponse("sent back email", () => emailSentBack(prisma, doc.bookingId, doc.travellerIndex, "document", note, `${doc.id}:${Date.now()}`));
      afterResponse("sent back on the phone", () => pushSentBack(prisma, doc.bookingId, doc.travellerIndex, "document", `${doc.id}:${Date.now()}`));
    }
    return ok({ id: doc.id, status });
  } catch (e) {
    console.error("[admin/documents:PATCH]", e);
    return serverError(publicErrorMessage(e, "That didn't go through"));
  }
}
