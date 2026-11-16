/**
 * PATCH & DELETE /api/user/travellers/[id]
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, badRequest, notFound, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const { id } = await params;
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const existing = await prisma.savedTraveller.findUnique({
      where: { id },
    });

    if (!existing || existing.userId !== auth.sub) {
      return notFound("Traveller record not found");
    }

    const body = await req.json().catch(() => ({}));
    const updateData: any = {};

    if (body.fullName !== undefined) {
      const fn = String(body.fullName).trim();
      if (fn.length < 2) return badRequest("Full name must have at least 2 characters.");
      updateData.fullName = fn;
    }
    if (body.gender !== undefined) updateData.gender = body.gender ? String(body.gender).trim().toUpperCase() : null;
    if (body.dateOfBirth !== undefined) updateData.dateOfBirth = body.dateOfBirth ? String(body.dateOfBirth).trim() : null;
    if (body.relationship !== undefined) updateData.relationship = body.relationship ? String(body.relationship).trim().toUpperCase() : null;
    if (body.phone !== undefined) updateData.phone = body.phone ? String(body.phone).trim() : null;
    if (body.email !== undefined) updateData.email = body.email ? String(body.email).trim().toLowerCase() : null;
    if (body.dietary !== undefined) updateData.dietary = String(body.dietary).trim();
    if (body.idType !== undefined) updateData.idType = body.idType ? String(body.idType).trim().toUpperCase() : null;
    if (body.idNumber !== undefined) updateData.idNumber = body.idNumber ? String(body.idNumber).trim() : null;

    if (body.isLead === true) {
      await prisma.savedTraveller.updateMany({
        where: { userId: auth.sub, isLead: true },
        data: { isLead: false },
      });
      updateData.isLead = true;
    } else if (body.isLead === false) {
      updateData.isLead = false;
    }

    const updated = await prisma.savedTraveller.update({
      where: { id },
      data: updateData,
    });

    return ok({ traveller: updated });
  } catch (e) {
    console.error("[user/travellers:PATCH]", e);
    return serverError();
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const { id } = await params;
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const existing = await prisma.savedTraveller.findUnique({
      where: { id },
    });

    if (!existing || existing.userId !== auth.sub) {
      return notFound("Traveller record not found");
    }

    await prisma.savedTraveller.delete({
      where: { id },
    });

    return ok({ success: true, deletedId: id });
  } catch (e) {
    console.error("[user/travellers:DELETE]", e);
    return serverError();
  }
}
