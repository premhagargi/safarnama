/**
 * GET & POST /api/user/travellers
 *
 * Manages customer saved co-travellers (MakeMyTrip / airline style).
 */
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, badRequest, unauthorized, serverError } from "@/lib/api";
import { idFields, publicTraveller } from "@/lib/saved-traveller";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const travellers = await prisma.savedTraveller.findMany({
      where: { userId: auth.sub },
      orderBy: [{ isLead: "desc" }, { createdAt: "desc" }],
    });

    return ok({
      travellers: travellers.map(publicTraveller),
      total: travellers.length,
    });
  } catch (e) {
    console.error("[user/travellers:GET]", e);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const body = await req.json().catch(() => ({}));
    const fullName = String(body.fullName || "").trim();
    if (!fullName || fullName.length < 2) {
      return badRequest("Full name is required (minimum 2 characters).");
    }

    const gender = body.gender ? String(body.gender).trim().toUpperCase() : null;
    const dateOfBirth = body.dateOfBirth ? String(body.dateOfBirth).trim() : null;
    const relationship = body.relationship ? String(body.relationship).trim().toUpperCase() : "SELF";
    const phone = body.phone ? String(body.phone).trim() : null;
    const email = body.email ? String(body.email).trim().toLowerCase() : null;
    const dietary = body.dietary ? String(body.dietary).trim() : "Standard";
    const id = idFields(body, auth.sub);
    if (!id.ok) return id.response;
    const isLead = Boolean(body.isLead);

    // A double click or a retry with the same key adds one traveller, not two.
    return await withIdempotency(
      // The key store keeps a hash of the body; an ID number has no business in it.
      { prisma, scope: "user.traveller.create", key: readIdempotencyKey(req.headers), userId: auth.sub, body: { ...body, idNumber: undefined } },
      async () => {
        // If marked as lead, unmark any previous lead traveller for this user
        if (isLead) {
          await prisma.savedTraveller.updateMany({
            where: { userId: auth.sub, isLead: true },
            data: { isLead: false },
          });
        }

        const traveller = await prisma.savedTraveller.create({
          data: {
            userId: auth.sub,
            fullName,
            gender,
            dateOfBirth,
            relationship,
            phone,
            email,
            dietary,
            ...id.data,
            isLead,
          },
        });

        return ok({ traveller: publicTraveller(traveller) }, 201);
      }
    );
  } catch (e) {
    console.error("[user/travellers:POST]", e);
    return serverError();
  }
}
