/** GET /api/admin/customers/:id   One customer with bookings, tickets, refunds, inquiries and a timeline. */
import { NextRequest } from "next/server";
import { ok, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { getCustomerDetail } from "@/lib/admin/customers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { id } = await params;
    if (!id || id.length > 64) return notFound("Customer not found");
    const detail = await getCustomerDetail(guard.prisma, id);
    if (!detail) return notFound("Customer not found");
    return ok(detail);
  } catch (e) {
    console.error("[admin/customers] detail failed", e);
    return serverError(publicErrorMessage(e, "Couldn't load this customer. Try again."));
  }
}
