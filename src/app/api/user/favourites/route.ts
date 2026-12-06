/**
 * GET & POST /api/user/favourites
 *
 * Full-stack customer favourites (wishlist) CRUD:
 * - GET: lists the authenticated customer's saved trips
 * - POST: creates/upserts a saved trip slug (or batch-syncs guest slugs on sign-in)
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, badRequest, unauthorized, serverError } from "@/lib/api";
import { allTrips } from "@/data/queries";

export const dynamic = "force-dynamic";

const VALID_SLUGS = new Set(allTrips().map((t) => t.slug));

function cleanNote(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim().slice(0, 200);
  return s.length > 0 ? s : null;
}

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const favourites = await prisma.savedTrip.findMany({
      where: { userId: auth.sub },
      orderBy: { createdAt: "desc" },
    });

    return ok({
      favourites,
      total: favourites.length,
    });
  } catch (e) {
    console.error("[user/favourites:GET]", e);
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

    // Batch sync (used when a guest logs in with saved trips in localStorage)
    if (Array.isArray(body.items)) {
      const items = (body.items as Array<{ tripSlug?: unknown; note?: unknown }>)
        .map((item) => ({
          tripSlug: String(item?.tripSlug || "").trim(),
          note: cleanNote(item?.note),
        }))
        .filter((item) => VALID_SLUGS.has(item.tripSlug));

      if (items.length > 0) {
        await Promise.all(
          items.map((item) =>
            prisma.savedTrip.upsert({
              where: {
                userId_tripSlug: {
                  userId: auth.sub,
                  tripSlug: item.tripSlug,
                },
              },
              create: {
                userId: auth.sub,
                tripSlug: item.tripSlug,
                note: item.note,
              },
              update: item.note !== null ? { note: item.note } : {},
            })
          )
        );
      }

      const favourites = await prisma.savedTrip.findMany({
        where: { userId: auth.sub },
        orderBy: { createdAt: "desc" },
      });
      return ok({ favourites, total: favourites.length });
    }

    const tripSlug = String(body.tripSlug || "").trim();
    if (!tripSlug || !VALID_SLUGS.has(tripSlug)) {
      return badRequest("A valid tripSlug is required.");
    }

    const note = cleanNote(body.note);

    const favourite = await prisma.savedTrip.upsert({
      where: {
        userId_tripSlug: {
          userId: auth.sub,
          tripSlug,
        },
      },
      create: {
        userId: auth.sub,
        tripSlug,
        note,
      },
      update: note !== null ? { note } : {},
    });

    return ok({ favourite }, 201);
  } catch (e) {
    console.error("[user/favourites:POST]", e);
    return serverError();
  }
}
