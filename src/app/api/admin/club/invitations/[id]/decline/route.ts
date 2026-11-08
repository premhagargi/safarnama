/**
 * POST /api/admin/club/invitations/[id]/decline
 *
 * Declines a Club Invitation request.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, notFound, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const inquiry = await prisma.inquiry.findUnique({ where: { id } });
    if (!inquiry) return notFound("Invitation request not found");

    const updated = await prisma.inquiry.update({
      where: { id },
      data: { status: "DECLINED" },
    });

    return ok({
      success: true,
      inquiryId: updated.id,
      status: updated.status,
    });
  } catch (e) {
    console.error("[admin/club/invitations/[id]/decline POST]", e);
    return serverError();
  }
}
