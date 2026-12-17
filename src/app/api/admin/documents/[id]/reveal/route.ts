/** POST /api/admin/documents/:id/reveal   The full details. Logged before they're returned. */
import { NextRequest } from "next/server";
import { publicErrorMessage, requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { piiReady } from "@/lib/pii";
import { logAccess, readDetails } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { prisma, admin } = guard;
    if (!piiReady()) return err("PII_KEY isn't set on this server.", 503, "NOT_READY");
    const doc = await prisma.travellerDocument.findUnique({ where: { id: (await params).id } });
    if (!doc || doc.purgedAt) return notFound("Document");
    await logAccess(prisma, { action: "REVEAL", bookingId: doc.bookingId, documentId: doc.id, adminId: admin.id, adminEmail: admin.email });
    const res = ok(readDetails(doc));
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (e) {
    console.error("[admin/documents/reveal]", e instanceof Error ? e.name : "unknown");
    return serverError(publicErrorMessage(e, "Couldn't open it. Was PII_KEY changed?"));
  }
}
