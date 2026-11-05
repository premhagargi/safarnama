/**
 * GET /api/admin/submissions
 *
 * Paginated list of Explorer form submissions.
 * Requires ADMIN or SUPER_ADMIN role.
 *
 * Query params:
 *   page     (default 1)
 *   limit    (default 50, max 200)
 *   campaign (filter by campaignId)
 *   q        (search by name/email/phone)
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
    const limit = Math.min(200, Math.max(1, parseInt(sp.get("limit") ?? "50")));
    const campaign = sp.get("campaign") ?? undefined;
    const q = sp.get("q")?.trim();

    const where = {
      ...(campaign ? { campaignId: campaign } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { normalizedPhone: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, submissions] = await Promise.all([
      prisma.explorerSubmission.count({ where }),
      prisma.explorerSubmission.findMany({
        where,
        select: {
          id: true,
          campaignId: true,
          fullName: true,
          email: true,
          normalizedPhone: true,
          gender: true,
          dreamDestination: true,
          revealedDestination: true,
          passSerial: true,
          referralCode: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const mapped = submissions.map((s) => ({
      ...s,
      name: s.fullName,
      phone: s.normalizedPhone,
      city: s.revealedDestination || "—",
      wishlist: s.dreamDestination,
      travelStyle: s.campaignId,
      budget: "—",
      groupSize: "1",
      payload: {},
    }));

    return ok({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      submissions: mapped,
      items: mapped,
    });
  } catch (e) {
    console.error("[admin/submissions]", e);
    return serverError();
  }
}
