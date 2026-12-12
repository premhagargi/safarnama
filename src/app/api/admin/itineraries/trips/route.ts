/** GET /api/admin/itineraries/trips   The site's trips an itinerary can start from. */
import { NextRequest } from "next/server";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/guard";
import { allTrips } from "@/data/queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const trips = allTrips()
    .map((t) => ({ slug: t.slug, name: t.name, type: t.type, days: t.itinerary.length, destination: t.destination }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return ok({ trips });
}
