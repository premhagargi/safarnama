/**
 * PUT    /api/user/push   { refreshToken, token, platform }   This phone may be sent notifications.
 * DELETE /api/user/push   { refreshToken }                    It may not any more.
 *
 * A phone's address belongs to its session, so signing out removes it too.
 */
import { NextRequest } from "next/server";
import { sessionOf } from "@/lib/app-session";
import { badRequest, err, ok, serverError, unauthorized } from "@/lib/api";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { noTable } from "@/lib/push/send";

export const dynamic = "force-dynamic";
const notYet = () => err("Notifications aren’t switched on yet. Try again later.", 503, "NOT_SET_UP");

async function phone(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) return { response: unauthorized() } as const;
  const prisma = getPrisma();
  if (!prisma) return { response: serverError("Database not configured") } as const;
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const session = typeof body.refreshToken === "string" ? await sessionOf(prisma, body.refreshToken) : null;
  if (!session || session.userId !== auth.sub) return { response: unauthorized("Sign in again on this phone.") } as const;
  return { prisma, session, body } as const;
}

export async function PUT(req: NextRequest) {
  try {
    const p = await phone(req);
    if ("response" in p) return p.response;
    const { token, platform } = p.body;
    if (typeof token !== "string" || !/^ExponentPushToken\[[\w:-]{10,200}\]$/.test(token)) return badRequest("That isn’t a phone’s address.");
    if (platform !== "ios" && platform !== "android") return badRequest("Say which kind of phone it is.");
    // The same phone may have belonged to another guest's session until a moment ago.
    await p.prisma.$transaction([
      p.prisma.pushDevice.deleteMany({ where: { token, sessionId: { not: p.session.id } } }),
      p.prisma.pushDevice.upsert({ where: { sessionId: p.session.id }, create: { sessionId: p.session.id, userId: p.session.userId, token, platform }, update: { token, platform } }),
    ]);
    return ok({ on: true });
  } catch (e) {
    if (noTable(e)) return notYet();
    console.error("[user/push:PUT]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const p = await phone(req);
    if ("response" in p) return p.response;
    await p.prisma.pushDevice.deleteMany({ where: { sessionId: p.session.id } });
    return ok({ on: false });
  } catch (e) {
    if (noTable(e)) return ok({ on: false });
    console.error("[user/push:DELETE]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
