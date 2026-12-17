/** GET /api/admin/documents/:id/file   The scan itself. Logged before it's sent. */
import { NextRequest, NextResponse } from "next/server";
import { publicErrorMessage, requireAdmin } from "@/lib/admin/guard";
import { err, notFound, serverError } from "@/lib/api";
import { piiReady } from "@/lib/pii";
import { logAccess, readFile } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { prisma, admin } = guard;
    if (!piiReady()) return err("PII_KEY isn't set on this server.", 503, "NOT_READY");
    const doc = await prisma.travellerDocument.findUnique({ where: { id: (await params).id } });
    if (!doc || doc.purgedAt) return notFound("Document");
    const file = await readFile(prisma, doc);
    if (!file) return notFound("File");
    await logAccess(prisma, { action: "FILE", bookingId: doc.bookingId, documentId: doc.id, adminId: admin.id, adminEmail: admin.email });
    return new NextResponse(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `inline; filename="document-${doc.travellerIndex + 1}.${EXT[file.mime] ?? "bin"}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[admin/documents/file]", e instanceof Error ? e.name : "unknown");
    return serverError(publicErrorMessage(e, "Couldn't open the file"));
  }
}
