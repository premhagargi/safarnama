/** POST /api/auth/app/signout   { refreshToken }   Signs this phone out. Answers the same whether or not it was signed in. */
import { NextRequest } from "next/server";
import { endAppSession } from "@/lib/app-session";
import { ok, serverError } from "@/lib/api";
import { getPrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    const body = (await req.json().catch(() => null)) as { refreshToken?: unknown } | null;
    if (typeof body?.refreshToken === "string") await endAppSession(prisma, body.refreshToken);
    return ok({ signedOut: true });
  } catch (e) {
    console.error("[auth/app/signout]", e);
    return serverError();
  }
}
