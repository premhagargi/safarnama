/**
 * PATCH & DELETE /api/user/favourites/[slug]
 *
 * Updates optional planning note or removes a trip from the authenticated customer's favourites.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, notFound, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const { slug } = await params;
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const existing = await prisma.savedTrip.findUnique({
      where: {
        userId_tripSlug: {
          userId: auth.sub,
          tripSlug: slug,
        },
      },
    });

    if (!existing) {
      return notFound("Favourite trip not found");
    }

    const body = await req.json().catch(() => ({}));
    const rawNote = body.note;
    const note =
      rawNote === undefined || rawNote === null
        ? null
        : String(rawNote).trim().slice(0, 200) || null;

    const updated = await prisma.savedTrip.update({
      where: { id: existing.id },
      data: { note },
    });

    return ok({ favourite: updated });
  } catch (e) {
    console.error("[user/favourites:PATCH]", e);
    return serverError();
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const { slug } = await params;
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const existing = await prisma.savedTrip.findUnique({
      where: {
        userId_tripSlug: {
          userId: auth.sub,
          tripSlug: slug,
        },
      },
    });

    if (!existing) {
      return notFound("Favourite trip not found");
    }

    await prisma.savedTrip.delete({
      where: { id: existing.id },
    });

    return ok({ success: true, deletedSlug: slug });
  } catch (e) {
    console.error("[user/favourites:DELETE]", e);
    return serverError();
  }
}
