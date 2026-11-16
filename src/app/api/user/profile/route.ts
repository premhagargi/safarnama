/**
 * GET & PATCH /api/user/profile
 *
 * Manages customer account details, home city origin, travel preferences, and B2B GSTIN.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, badRequest, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const user = await prisma.user.findUnique({
      where: { id: auth.sub },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        originCity: true,
        travelStyle: true,
        companyName: true,
        gstin: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) return unauthorized("User not found");

    return ok({ user });
  } catch (e) {
    console.error("[user/profile:GET]", e);
    return serverError();
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const body = await req.json().catch(() => ({}));
    const updateData: any = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2) return badRequest("Name must be at least 2 characters.");
      updateData.name = name;
    }

    if (body.originCity !== undefined) {
      updateData.originCity = body.originCity ? String(body.originCity).trim().toLowerCase() : null;
    }

    if (body.travelStyle !== undefined) {
      updateData.travelStyle = body.travelStyle ? String(body.travelStyle).trim() : null;
    }

    if (body.companyName !== undefined) {
      updateData.companyName = body.companyName ? String(body.companyName).trim() : null;
    }

    if (body.gstin !== undefined) {
      const gstin = String(body.gstin).trim().toUpperCase();
      if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
        return badRequest("Invalid GSTIN format (e.g. 29AAAAA0000A1Z5).");
      }
      updateData.gstin = gstin || null;
    }

    const updated = await prisma.user.update({
      where: { id: auth.sub },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        originCity: true,
        travelStyle: true,
        companyName: true,
        gstin: true,
        updatedAt: true,
      },
    });

    return ok({ user: updated });
  } catch (e) {
    console.error("[user/profile:PATCH]", e);
    return serverError();
  }
}
