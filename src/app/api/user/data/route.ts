/**
 * POST   Download my data.   Body: { code, challengeToken }
 * DELETE Delete my account.  Body: { code, challengeToken }
 *
 * Signed in is not enough for either: the emailed code proves the inbox.
 */
import { NextRequest } from "next/server";
import type { PrismaClient } from "@prisma/client";
import { getAuthFromRequest, buildLogoutCookie } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, ok, serverError, unauthorized } from "@/lib/api";
import { checkEmailCode } from "@/lib/email-code";
import { checkRateLimit } from "@/lib/rate-limit";
import { deleteAccount, deletionBlocker, exportAccount } from "@/lib/account-data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Proof = { response: Response } | { response?: undefined; prisma: PrismaClient; userId: string };

async function prove(req: NextRequest, forDelete: boolean): Promise<Proof> {
  const auth = getAuthFromRequest(req);
  if (!auth) return { response: unauthorized() };
  const prisma = getPrisma();
  if (!prisma) return { response: serverError("Database not configured") };
  if (!checkRateLimit(`account-data:${auth.sub}`, 10, 10 * 60 * 1000).allowed) return { response: err("Too many tries. Wait a few minutes.", 429, "RATE_LIMITED") };
  const user = await prisma.user.findUnique({ where: { id: auth.sub }, select: { email: true } });
  if (!user) return { response: unauthorized() };
  // Say why before spending the code.
  if (forDelete) {
    const blocker = await deletionBlocker(prisma, auth.sub);
    if (blocker) return { response: err(blocker, 409, "DELETE_BLOCKED") };
  }
  const body = (await req.json().catch(() => ({}))) as { code?: unknown; challengeToken?: unknown };
  const problem = checkEmailCode(user.email, body.code, body.challengeToken);
  if (problem) return { response: err(problem, 400, "CODE_REQUIRED") };
  return { prisma, userId: auth.sub };
}

export async function POST(req: NextRequest) {
  try {
    const found = await prove(req, false);
    if (found.response) return found.response;
    return ok(await exportAccount(found.prisma, found.userId));
  } catch (e) {
    console.error("[user/data:POST]", e);
    return serverError();
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const found = await prove(req, true);
    if (found.response) return found.response;
    const result = await deleteAccount(found.prisma, found.userId);
    const response = ok(result);
    response.headers.set("Set-Cookie", buildLogoutCookie());
    return response;
  } catch (e) {
    console.error("[user/data:DELETE]", e);
    return serverError();
  }
}
