/** Looks up a shared itinerary by its reference and the guest's link token. */
import type { NextRequest } from "next/server";
import type { PrismaClient, Itinerary } from "@prisma/client";
import { tokenMatches } from "./server";
import { SHARED_ITINERARY } from "./types";

export function readGuestToken(req: NextRequest, body?: { t?: unknown } | null): string | null {
  const t = body?.t ?? req.nextUrl.searchParams.get("t") ?? req.headers.get("x-itinerary-token");
  return typeof t === "string" && t.length <= 64 ? t : null;
}

/** Null when the reference, token or status don't allow the guest to see it. Same answer for each, on purpose. */
export async function findShared(prisma: PrismaClient, reference: string, token: string | null): Promise<Itinerary | null> {
  if (!token || reference.length > 40) return null;
  const row = await prisma.itinerary.findUnique({ where: { reference: reference.toUpperCase() } });
  if (!row || !tokenMatches(row.shareToken, token) || !SHARED_ITINERARY.includes(row.status)) return null;
  return row;
}
