/**
 * GET /api/itineraries/:reference?t=TOKEN   The guest's view of a shared itinerary.
 * Counts the view, except when the team opens it from the CRM.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { getAuthFromRequest } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { findShared, readGuestToken } from "@/lib/itinerary/public";
import { toPublic } from "@/lib/itinerary/server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ reference: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const limit = checkRateLimit(`itinerary-view:${getClientIp(req)}`, 60, 10 * 60_000);
  if (!limit.allowed) return err("Too many tries. Wait a few minutes and open the link again.", 429, "RATE_LIMITED");
  const prisma = getPrisma();
  if (!prisma) return serverError("Database connection unavailable");
  const { reference } = await params;
  try {
    const row = await findShared(prisma, decodeURIComponent(reference), readGuestToken(req));
    if (!row) return err("This link doesn't open an itinerary. Ask the team for a fresh one.", 404, "NOT_FOUND");

    const viewer = getAuthFromRequest(req);
    const isTeam = viewer?.role === "ADMIN" || viewer?.role === "SUPER_ADMIN";
    if (!isTeam) {
      const now = new Date();
      await prisma.itinerary.update({
        where: { id: row.id },
        data: { viewCount: { increment: 1 }, lastViewedAt: now, ...(row.firstViewedAt ? {} : { firstViewedAt: now }) },
      });
    }
    return ok({ itinerary: toPublic(row) }, 200);
  } catch (e) {
    console.error("[itineraries/:reference GET]", e);
    return serverError("Couldn't open the itinerary. Try again in a moment.");
  }
}
