/**
 * GET /api/packages
 * Returns all active packages with real-time seat availability.
 * Public endpoint — no auth required.
 * Cache: short-lived (30s) to balance freshness vs DB load.
 */
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const prisma = getPrisma();
    if (!prisma) {
      // Fallback: return empty list rather than crashing
      return ok([]);
    }

    const packages = await prisma.package.findMany({
      where: { isActive: true },
      select: {
        id: true,
        slug: true,
        name: true,
        type: true,
        destination: true,
        durationDays: true,
        durationNights: true,
        priceFrom: true,
        seatsTotal: true,
        seatsAvailable: true,
        seatsOnHold: true,
        provisional: true,
        shortDesc: true,
      },
      orderBy: { createdAt: "asc" },
    });

    const response = ok(
      packages.map((p) => ({
        ...p,
        priceFrom: Number(p.priceFrom),
        seatsLeft: p.seatsAvailable,
        soldOut: p.seatsAvailable <= 0,
        almostGone: p.seatsAvailable > 0 && p.seatsAvailable <= 3,
      }))
    );

    // 30-second shared cache — seat counts change on every booking
    response.headers.set(
      "Cache-Control",
      "public, s-maxage=30, stale-while-revalidate=60"
    );
    return response;
  } catch (e) {
    console.error("[packages]", e);
    return serverError();
  }
}
