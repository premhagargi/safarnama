/**
 * GET /api/admin/inquiries
 *
 * Every form submission that is not a booking. ADMIN / SUPER_ADMIN only.
 * Query params: page, limit, kind (LEAD|TRIP|PARTNER|SCOUT), status, q
 */
import { cameFromFor } from "@/lib/attribution";
import { NextRequest } from "next/server";
import type { InquiryKind, InquiryStatus } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, parsePagination } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

const KINDS: InquiryKind[] = ["LEAD", "TRIP", "PARTNER", "SCOUT"];
const STATUSES: InquiryStatus[] = ["NEW", "CONTACTED", "APPROVED", "DECLINED", "ARCHIVED"];

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const sp = req.nextUrl.searchParams;
    // Bad or missing numbers fall back to defaults instead of turning into NaN.
    const { page, limit } = parsePagination(sp, { limit: 50, maxLimit: 100 });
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

    const cameFrom = await cameFromFor(prisma, "INQUIRY", items.map((i) => i.id));
    return ok({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      newByKind,
      items: items.map((i) => ({ ...i, cameFrom: cameFrom.get(i.id) ?? null })),
    });
  } catch (e) {
    console.error("[admin/inquiries]", e);
    return serverError();
  }
}
