/**
 * POST /api/visits   The site reports one arrival: { path, search, referrer }.
 * Stores where it came from against a random visitor id in an HTTP-only cookie.
 * Always answers 204: a visitor must never see anything go wrong here.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isMissingTable } from "@/lib/idempotency";
import { isBot, newVisitorId, readTouch, readVisitorId, recordVisit, VISITOR_COOKIE, VISITOR_DAYS } from "@/lib/attribution";

export const dynamic = "force-dynamic";

const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** Forgets this browser's visitor number, when someone withdraws consent. */
export async function DELETE() {
  const res = done();
  res.cookies.set(VISITOR_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

export async function POST(req: NextRequest) {
  try {
    if (isBot(req.headers.get("user-agent"))) return done();
    if (!checkRateLimit(`visit:${getClientIp(req)}`, 60, 60_000).allowed) return done();
    const body = (await req.json().catch(() => null)) as { path?: unknown; search?: unknown; referrer?: unknown } | null;
    const path = typeof body?.path === "string" ? body.path : "";
    if (!/^\/(?!\/)/.test(path) || /^\/(admin|review|documents)(\/|$)/.test(path)) return done();
    const search = typeof body?.search === "string" ? body.search.slice(0, 1000) : "";
    const touch = readTouch(search, body?.referrer, req.headers.get("host") ?? "");
    const prisma = getPrisma();
    if (!touch || !prisma) return done();

    const visitorId = readVisitorId(req) ?? newVisitorId();
    await recordVisit(prisma, visitorId, touch, path);
    const res = done();
    res.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: VISITOR_DAYS * 86_400,
    });
    return res;
  } catch (e) {
    if (!isMissingTable(e)) console.error("[visits]", e);
    return done();
  }
}
