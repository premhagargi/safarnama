/** PATCH /api/admin/suppliers/:id   Edits a supplier; { archived: true|false } moves it out of or back into the list. */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { isMissingTable, readSupplier } from "@/lib/admin/suppliers";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (typeof body?.archived === "boolean" && Object.keys(body).length === 1) {
      const supplier = await guard.prisma.supplier.update({ where: { id }, data: { archivedAt: body.archived ? new Date() : null } });
      return ok({ supplier });
    }
    const read = readSupplier(body);
    if (!read.ok) return err(read.error, 400, "INVALID");
    return ok({ supplier: await guard.prisma.supplier.update({ where: { id }, data: read.value }) });
  } catch (e) {
    if ((e as { code?: string })?.code === "P2025") return notFound("Supplier not found");
    if (isMissingTable(e)) return err("Run docs/db/2026-12-30-add-suppliers.sql first.", 503, "NOT_READY");
    console.error("[admin/suppliers PATCH]", e);
    return serverError();
  }
}
