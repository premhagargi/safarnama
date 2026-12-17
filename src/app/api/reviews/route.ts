/** GET /api/reviews?trip=<slug>&page=2   The next published reviews for a trip, newest first. */
import { NextRequest } from "next/server";
import { ok, err } from "@/lib/api";
import { reviewPage } from "@/lib/reviews/public";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const trip = req.nextUrl.searchParams.get("trip") ?? "";
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1");
  if (!/^[a-z0-9-]{1,100}$/.test(trip) || !Number.isInteger(page) || page < 1 || page > 500) return err("Unknown trip or page", 400);
  const res = ok({ reviews: await reviewPage(trip, page) });
  res.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return res;
}
