/**
 * GET /api/health/db
 * Detailed database health — latency, connection pool, table counts.
 */
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const prisma = getPrisma();

  if (!prisma) {
    return NextResponse.json(
      { status: "down", reason: "DATABASE_URL not configured" },
      { status: 503 }
    );
  }

  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - start;
    // A second query on the now-open connection: the plain round trip to the
    // database, without connecting. Tells a far-away database from a slow connect.
    const again = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const roundTripMs = Date.now() - again;

    // Count key tables to prove schema is migrated
    const [submissions, users, packages, bookings] = await Promise.all([
      prisma.explorerSubmission.count(),
      prisma.user.count(),
      prisma.package.count(),
      prisma.booking.count(),
    ]);

    return NextResponse.json({
      status: "ok",
      latencyMs,
      roundTripMs,
      // Where this function ran (Vercel sets it), to compare with the database's region.
      functionRegion: process.env.VERCEL_REGION ?? null,
      counts: { submissions, users, packages, bookings },
      timestamp: new Date().toISOString(),
    });
  } catch (e: unknown) {
    return NextResponse.json(
      {
        status: "down",
        reason: e instanceof Error ? e.message : "Unknown DB error",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
