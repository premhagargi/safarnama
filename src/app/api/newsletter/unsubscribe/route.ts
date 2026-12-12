/**
 * POST /api/newsletter/unsubscribe   Public. One click, no sign-in.
 *   Mail apps' one-click button posts here with ?token=&s= (RFC 8058).
 *   The unsubscribe page posts { token, s?, action: "unsubscribe" | "resubscribe" }.
 * Answers the same whether or not the token exists, so addresses can't be probed.
 * GET is deliberately not supported: link scanners must not unsubscribe anyone.
 */
import { NextRequest } from "next/server";
import { ok, err, serverError } from "@/lib/api";
import { getPrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export async function POST(req: NextRequest) {
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");

  const sp = req.nextUrl.searchParams;
  let token = sp.get("token");
  let sendId = sp.get("s");
  let action = "unsubscribe";
  if ((req.headers.get("content-type") ?? "").includes("application/json")) {
    const body = (await req.json().catch(() => null)) as { token?: unknown; s?: unknown; action?: unknown } | null;
    if (typeof body?.token === "string") token = body.token;
    if (typeof body?.s === "string") sendId = body.s;
    if (body?.action === "resubscribe") action = "resubscribe";
  }
  if (!token || !TOKEN.test(token)) return err("This link is not valid", 400);

  try {
    const sub = await prisma.emailSubscriber.findUnique({ where: { unsubscribeToken: token }, select: { id: true, status: true } });
    if (!sub) return ok({ status: "UNSUBSCRIBED" });
    const now = new Date();

    if (action === "resubscribe") {
      // Only someone who unsubscribed themselves can come back through their own link.
      if (sub.status === "UNSUBSCRIBED") {
        await prisma.emailSubscriber.update({
          where: { id: sub.id },
          data: { status: "SUBSCRIBED", unsubscribedAt: null, consentAt: now, consentNote: "Resubscribed from their unsubscribe page" },
        });
        return ok({ status: "SUBSCRIBED" });
      }
      return ok({ status: sub.status });
    }

    if (sub.status === "SUBSCRIBED") {
      await prisma.emailSubscriber.update({ where: { id: sub.id }, data: { status: "UNSUBSCRIBED", unsubscribedAt: now } });
      const send =
        sendId && /^[a-z0-9]{10,40}$/i.test(sendId)
          ? await prisma.newsletterSend.findFirst({ where: { id: sendId, subscriberId: sub.id }, select: { id: true, newsletterId: true } })
          : null;
      if (send) {
        await prisma.$transaction([
          prisma.newsletterSend.update({ where: { id: send.id }, data: { unsubscribedAt: now } }),
          prisma.newsletterEvent.create({ data: { newsletterId: send.newsletterId, sendId: send.id, type: "unsubscribed", occurredAt: now } }),
        ]);
      }
    }
    return ok({ status: sub.status === "SUBSCRIBED" ? "UNSUBSCRIBED" : sub.status });
  } catch (e) {
    console.error("[newsletter/unsubscribe]", e);
    return serverError("Couldn't update your preferences. Please try again.");
  }
}
