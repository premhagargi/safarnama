/**
 * GET /api/catalogue
 * Every trip with its dates, prices, plan and photos, for the phone app.
 * Public. Answers 304 when the app already holds this version. Live seat
 * counts stay in /api/packages.
 */
import { NextRequest, NextResponse } from "next/server";
import { ok, serverError } from "@/lib/api";
import { catalogue } from "@/data/catalogue";

export const dynamic = "force-dynamic";

const CACHE = "public, max-age=0, s-maxage=300, stale-while-revalidate=3600";

export async function GET(req: NextRequest) {
  try {
    const data = catalogue();
    const etag = `"${data.version}"`;
    const headers = { ETag: etag, "Cache-Control": CACHE };
    if (req.headers.get("if-none-match")?.replace(/^W\//, "") === etag) return new NextResponse(null, { status: 304, headers });
    const res = ok(data);
    Object.entries(headers).forEach(([k, v]) => res.headers.set(k, v));
    return res;
  } catch (e) {
    console.error("[catalogue]", e);
    return serverError();
  }
}
