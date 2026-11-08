/**
 * GET /api/admin/club/invitations
 *
 * Lists requested club invitations submitted through the private club desk
 * and landing page invitation portals.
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

    const url = new URL(req.url);
    const statusFilter = url.searchParams.get("status");

    const rawInquiries = await prisma.inquiry.findMany({
      where: {
        OR: [
          { kind: "LEAD" },
          { subject: { contains: "club", mode: "insensitive" } },
        ],
        ...(statusFilter && statusFilter !== "ALL"
          ? { status: statusFilter as any }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const invitations = rawInquiries
      .map((inq) => {
        const payload = (inq.payload as Record<string, unknown>) || {};
        const isClub =
          payload.source === "club_invitation" ||
          inq.subject?.toLowerCase().includes("club") ||
          payload.travelStyle ||
          inq.kind === "LEAD";

        return {
          id: inq.id,
          name: inq.name,
          email: inq.email || (payload.email as string) || null,
          phone: inq.phone || (payload.whatsapp as string) || null,
          normalizedPhone: inq.normalizedPhone,
          status: inq.status,
          city: (payload.city as string) || "General",
          wishlist:
            (payload.destinationWishlist as string) ||
            (payload.circuit as string) ||
            inq.subject ||
            "Batch Nº 001",
          travelStyle: (payload.travelStyle as string) || null,
          source: (payload.source as string) || "club_invitation",
          adminNotes: inq.adminNotes,
          passSerial: (payload.passSerial as string) || null,
          createdAt: inq.createdAt.toISOString(),
          isClubDirect: payload.source === "club_invitation",
        };
      })
      .filter((inv) => inv.isClubDirect || inv.source === "club_invitation");

    return ok({
      invitations,
      total: invitations.length,
    });
  } catch (e) {
    console.error("[admin/club/invitations GET]", e);
    return serverError();
  }
}
