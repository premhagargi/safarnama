/**
 * PATCH /api/admin/inquiries/[id]
 *
 * Move an inquiry through its lifecycle and/or leave a note.
 * Body: { status?: NEW|CONTACTED|APPROVED|DECLINED|ARCHIVED, adminNotes?: string }
 */
import { NextRequest } from "next/server";
import type { InquiryStatus } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

const STATUSES: InquiryStatus[] = ["NEW", "CONTACTED", "APPROVED", "DECLINED", "ARCHIVED"];

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const body = await req.json().catch(() => null);
    if (!body) return err("Request body required");

    let status = body.status as string | undefined;
    if (status) {
      if (status === "QUALIFIED" || status === "CONVERTED") {
        status = "APPROVED";
      }
      if (!STATUSES.includes(status as InquiryStatus)) {
        return err(`status must be one of: ${STATUSES.join(", ")}`);
      }
    }
    const adminNotes = typeof body.adminNotes === "string" ? body.adminNotes.slice(0, 2000) : undefined;
    if (!status && adminNotes === undefined) return err("Nothing to update");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const existing = await prisma.inquiry.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return notFound("Inquiry not found");

    const updated = await prisma.inquiry.update({
      where: { id },
      data: {
        ...(status ? { status: status as InquiryStatus } : {}),
        ...(adminNotes !== undefined ? { adminNotes } : {}),
      },
      select: { id: true, status: true, adminNotes: true },
    });
    return ok(updated);
  } catch (e) {
    console.error("[admin/inquiries PATCH]", e);
    return serverError();
  }
}
