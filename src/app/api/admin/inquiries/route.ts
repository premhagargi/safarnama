/**
 * GET /api/admin/inquiries
 *
 * Every form submission that is not a booking. ADMIN / SUPER_ADMIN only.
 * Query params: page, limit, kind (LEAD|TRIP|PARTNER|SCOUT), status, q
 */
import { NextRequest } from "next/server";
import type { InquiryKind, InquiryStatus } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

const KINDS: InquiryKind[] = ["LEAD", "TRIP", "PARTNER", "SCOUT"];
const STATUSES: InquiryStatus[] = ["NEW", "CONTACTED", "APPROVED", "DECLINED", "ARCHIVED"];

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, parseInt(sp.get("page") ?? "1"));
    const limit = Math.min(100, Math.max(1, parseInt(sp.get("limit") ?? "50")));
    const kind = sp.get("kind") as InquiryKind | null;
    const status = sp.get("status") as InquiryStatus | null;
    const q = sp.get("q")?.trim();

    const where = {
      ...(kind && KINDS.includes(kind) ? { kind } : {}),
      ...(status && STATUSES.includes(status) ? { status } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { subject: { contains: q, mode: "insensitive" as const } },
              { normalizedPhone: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, byKind, items] = await Promise.all([
      prisma.inquiry.count({ where }),
      prisma.inquiry.groupBy({ by: ["kind"], where: { status: "NEW" }, _count: { id: true } }),
      prisma.inquiry.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          kind: true,
          status: true,
          name: true,
          email: true,
          phone: true,
          subject: true,
          payload: true,
          referralCode: true,
          adminNotes: true,
          createdAt: true,
        },
      }),
    ]);

    const newByKind: Record<string, number> = {};
    for (const g of byKind) newByKind[g.kind] = g._count.id;

    return ok({ total, page, limit, pages: Math.ceil(total / limit), newByKind, items });
  } catch (e) {
    console.error("[admin/inquiries]", e);
    return serverError();
  }
}
