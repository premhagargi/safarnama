/**
 * POST /api/user/passports/:travellerId/reveal   Body: { code, challengeToken }
 * The full passport number, only after an emailed code proves the inbox: being
 * signed in on a shared or lost phone isn't enough to read it.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, notFound, ok, serverError, unauthorized } from "@/lib/api";
import { checkEmailCode } from "@/lib/email-code";
import { piiReady } from "@/lib/pii";
import { checkRateLimit } from "@/lib/rate-limit";
import { readPassport, tableMissing } from "@/lib/passports/service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ travellerId: string }> }) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");
    if (!piiReady()) return err("Saved passports aren't switched on yet.", 503, "NOT_READY");
    if (!checkRateLimit(`passport-reveal:${auth.sub}`, 10, 10 * 60_000).allowed) return err("Too many tries. Wait a few minutes.", 429);
    const { travellerId } = await params;
    const [user, passport] = await Promise.all([
      prisma.user.findUnique({ where: { id: auth.sub }, select: { email: true } }),
      prisma.savedPassport.findFirst({ where: { travellerId, userId: auth.sub } }),
    ]);
    if (!user) return unauthorized();
    if (!passport) return notFound("Passport");
    const body = (await req.json().catch(() => ({}))) as { code?: unknown; challengeToken?: unknown };
    const problem = checkEmailCode(user.email, body.code, body.challengeToken);
    if (problem) return err(problem, 400, "CODE_REQUIRED");
    const res = ok({ number: readPassport(passport).number });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (e) {
    if (tableMissing(e)) return err("Saved passports aren't switched on yet.", 503, "NOT_READY");
    console.error("[user/passports/reveal]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
