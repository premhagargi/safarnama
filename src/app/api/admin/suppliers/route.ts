/** GET /api/admin/suppliers   The team's suppliers.  POST   Adds one. */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { err, ok, serverError } from "@/lib/api";
import { isMissingTable, readSupplier } from "@/lib/admin/suppliers";

export const dynamic = "force-dynamic";
const NOT_READY = "Suppliers need docs/db/2026-12-30-add-suppliers.sql run in Supabase first.";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const archived = new URL(req.url).searchParams.get("archived") === "1";
  try {
    const suppliers = await guard.prisma.supplier.findMany({
      where: archived ? {} : { archivedAt: null },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      include: { _count: { select: { costs: true } } },
    });
    return ok({ ready: true, suppliers });
  } catch (e) {
    if (isMissingTable(e)) return ok({ ready: false, suppliers: [] });
    console.error("[admin/suppliers GET]", e);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const read = readSupplier(await req.json().catch(() => null));
  if (!read.ok) return err(read.error, 400, "INVALID");
  try {
    return ok({ supplier: await guard.prisma.supplier.create({ data: read.value }) }, 201);
  } catch (e) {
    if (isMissingTable(e)) return err(NOT_READY, 503, "NOT_READY");
    console.error("[admin/suppliers POST]", e);
    return serverError();
  }
}
