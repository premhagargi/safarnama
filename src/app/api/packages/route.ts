/**
 * GET /api/packages
 * Returns all active packages with real-time seat availability.
 * Public endpoint — no auth required.
 * Cache: short-lived (30s) to balance freshness vs DB load.
 */
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, serverError } from "@/lib/api";
import { allTrips } from "@/data/queries";
import { releaseLapsedHolds } from "@/lib/seat-ledger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const prisma = getPrisma();
    if (!prisma) {
      // Fallback: return empty list rather than crashing
      return ok([]);
    }

    await releaseLapsedHolds(prisma);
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

    const knownSlugs = new Set(packages.map((p) => p.slug));
    const fallbacks: Array<{
      id: string;
      slug: string;
      name: string;
      type: "TOUR" | "VACATION";
      destination: string;
      durationDays: number;
      durationNights: number;
      priceFrom: number;
      seatsTotal: number;
      seatsAvailable: number;
      seatsOnHold: number;
      provisional: boolean;
      shortDesc: string | null;
      seatsLeft: number;
      soldOut: boolean;
      almostGone: boolean;
    }> = [];

    for (const t of allTrips()) {
      for (const dep of t.departures) {
        for (const o of dep.origins) {
          const s = `${t.slug}--${dep.id}--${o.city}`;
          if (!knownSlugs.has(s)) {
            fallbacks.push({
              id: s,
              slug: s,
              name: `${t.name} · ${dep.start}`,
              type: t.type === "tour" ? "TOUR" : "VACATION",
              destination: t.destination,
              durationDays: t.days,
              durationNights: t.nights,
              priceFrom: o.pricePerPerson,
              seatsTotal: o.seatsTotal,
              seatsAvailable: o.seatsAvailable,
              seatsOnHold: 0,
              provisional: t.provisional,
              shortDesc: t.subline,
              seatsLeft: o.seatsAvailable,
              soldOut: o.seatsAvailable <= 0,
              almostGone: o.seatsAvailable > 0 && o.seatsAvailable <= 3,
            });
          }
        }
      }
    }

    const response = ok([
      ...packages.map((p) => ({
        ...p,
        priceFrom: Number(p.priceFrom),
        seatsLeft: p.seatsAvailable,
        soldOut: p.seatsAvailable <= 0,
        almostGone: p.seatsAvailable > 0 && p.seatsAvailable <= 3,
      })),
      ...fallbacks,
    ]);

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
