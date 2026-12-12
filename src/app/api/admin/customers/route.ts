/**
 * GET /api/admin/customers   Customers with bookings, value and service state.
 *
 * Query: page, limit, q (name, email or phone), segment = all | attention | upcoming.
 * Sorted newest account first, with id as a tie-breaker so pages never overlap.
 */
import { NextRequest } from "next/server";
import { ok, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { CUSTOMER_SEGMENTS, listCustomers } from "@/lib/admin/customers";
import type { CustomerListResponse } from "@/lib/admin/contracts";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const segment = pickEnum(sp.get("segment"), CUSTOMER_SEGMENTS) ?? "all";
    const q = sp.get("q")?.trim().slice(0, 100) || undefined;

    const { total, customers } = await listCustomers(guard.prisma, { q, segment, skip, limit });
    const body: CustomerListResponse = { ...pageMeta(total, page, limit), customers };
    return ok(body);
  } catch (e) {
    console.error("[admin/customers] list failed", e);
    return serverError(publicErrorMessage(e, "Couldn't load customers. Try again."));
  }
}
