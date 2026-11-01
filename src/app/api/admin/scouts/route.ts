/**
 * GET /api/admin/scouts
 *
 * All Scout profiles. Requires ADMIN or SUPER_ADMIN.
 * Query params: page, limit, cohort, q (search name/email)
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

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
    const cohort = sp.get("cohort") ?? undefined;
    const q = sp.get("q")?.trim();

    const where = {
      ...(cohort ? { cohort } : {}),
      ...(q
        ? {
            user: {
              OR: [
                { name: { contains: q, mode: "insensitive" as const } },
                { email: { contains: q, mode: "insensitive" as const } },
              ],
            },
          }
        : {}),
    };

    const [total, scouts] = await Promise.all([
      prisma.scout.count({ where }),
      prisma.scout.findMany({
        where,
        select: {
          id: true,
          cohort: true,
          onboardedAt: true,
          totalReferrals: true,
          totalConverted: true,
          createdAt: true,
          user: { select: { name: true, email: true, phone: true } },
          referralLink: { select: { code: true, clicks: true } },
          onboarding: { select: { submittedAt: true } },
          rewards: {
            select: { id: true, status: true, data: true },
            orderBy: { createdAt: "desc" as const },
            take: 3,
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return ok({ total, page, limit, pages: Math.ceil(total / limit), scouts });
  } catch (e) {
    console.error("[admin/scouts]", e);
    return serverError();
  }
}
