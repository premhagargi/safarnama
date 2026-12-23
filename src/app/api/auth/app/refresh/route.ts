/**
 * POST /api/auth/app/refresh   { refreshToken }
 * The phone app trades its refresh token for the next pair. 401 SIGNED_OUT means sign in again.
 */
import { NextRequest } from "next/server";
import { refreshAppSession } from "@/lib/app-session";
import { err, ok, serverError } from "@/lib/api";
import { getPrisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  const rl = checkRateLimit(`app-refresh:${getClientIp(req)}`, 60, 10 * 60 * 1000);
  if (!rl.allowed) return err(`Too many tries. Wait ${rl.retryAfterSeconds}s and try again.`, 429, "RATE_LIMITED");
  try {
    const body = (await req.json().catch(() => null)) as { refreshToken?: unknown } | null;
    const given = typeof body?.refreshToken === "string" ? body.refreshToken : "";
    const session = /^[\w-]{43}$/.test(given) ? await refreshAppSession(prisma, given) : null;
    return session ? ok(session) : err("Sign in again to carry on.", 401, "SIGNED_OUT");
  } catch (e) {
    console.error("[auth/app/refresh]", e);
    return serverError();
  }
}
