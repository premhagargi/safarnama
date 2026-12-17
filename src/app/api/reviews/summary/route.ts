/** GET /api/reviews/summary   { [tripSlug]: { average, count } } for trips with published reviews. */
import { ok } from "@/lib/api";
import { ratingSummaries } from "@/lib/reviews/public";

export const dynamic = "force-dynamic";

export async function GET() {
  const res = ok(await ratingSummaries());
  res.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return res;
}
