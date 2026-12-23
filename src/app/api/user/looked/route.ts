/**
 * PUT    /api/user/looked   { trips: [slug], city, leftCheckout?: departure id }   Remember these, if they agreed to it.
 * PATCH  /api/user/looked   { trip, muted: true }    No more about this one.
 * DELETE /api/user/looked   { trip }                 Forget it.
 */
import { NextRequest } from "next/server";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { isCity, remember, tripFor } from "@/lib/push/looked";
import { noTable } from "@/lib/push/send";

export const dynamic = "force-dynamic";
const MOST = 20;

async function handle(req: NextRequest, run: (prisma: NonNullable<ReturnType<typeof getPrisma>>, userId: string, body: Record<string, unknown>) => Promise<Response>) {
  const auth = getAuthFromRequest(req);
  if (!auth) return unauthorized();
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    return await run(prisma, auth.sub, ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>);
  } catch (e) {
    if (noTable(e)) return ok({ remembered: 0 });
    console.error("[user/looked]", e);
    return serverError();
  }
}

export const PUT = (req: NextRequest) =>
  handle(req, async (prisma, userId, body) => {
    const trips = (Array.isArray(body.trips) ? body.trips : []).slice(0, MOST).flatMap((s) => (typeof s === "string" ? (tripFor(s) ?? []) : []));
    const city = body.city;
    if (trips.length === 0 || !isCity(city)) return badRequest("Say which trip, and from which city.");
    const dep = typeof body.leftCheckout === "string" && trips[0].departures.some((d) => d.id === body.leftCheckout) ? body.leftCheckout : null;
    let remembered = 0;
    for (const trip of trips) if (await remember(prisma, userId, { trip, city, leftCheckout: dep })) remembered++;
    return ok({ remembered });
  });

export const PATCH = (req: NextRequest) =>
  handle(req, async (prisma, userId, body) => {
    if (typeof body.trip !== "string" || typeof body.muted !== "boolean") return badRequest("Say which trip.");
    const { count } = await prisma.lookedTrip.updateMany({ where: { userId, tripSlug: body.trip }, data: { muted: body.muted } });
    return ok({ remembered: count });
  });

export const DELETE = (req: NextRequest) =>
  handle(req, async (prisma, userId, body) => {
    if (typeof body.trip !== "string") return badRequest("Say which trip.");
    const { count } = await prisma.lookedTrip.deleteMany({ where: { userId, tripSlug: body.trip } });
    return ok({ remembered: 0, forgotten: count });
  });
