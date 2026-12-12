/**
 * GET /api/packages/[slug]
 * Single package detail + real-time seat count.
 * Public — no auth required.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, notFound, serverError } from "@/lib/api";
import { releaseLapsedHolds } from "@/lib/seat-ledger";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const held = await prisma.package.findUnique({ where: { slug }, select: { id: true, seatsOnHold: true } });
    if (held && held.seatsOnHold > 0) await releaseLapsedHolds(prisma, { packageId: held.id });
    const pkg = await prisma.package.findUnique({
      where: { slug },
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
        isActive: true,
        provisional: true,
        shortDesc: true,
        updatedAt: true,
      },
    });

    if (!pkg || !pkg.isActive) return notFound("Package not found");

    return ok({
      ...pkg,
      priceFrom: Number(pkg.priceFrom),
      seatsLeft: pkg.seatsAvailable,
      soldOut: pkg.seatsAvailable <= 0,
      almostGone: pkg.seatsAvailable > 0 && pkg.seatsAvailable <= 3,
    });
  } catch (e) {
    console.error("[packages/[slug]]", e);
    return serverError();
  }
}
