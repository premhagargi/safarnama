/**
 * POST /api/webhooks/resend   Delivery events from Resend (Svix-signed).
 *
 * Every event is verified, recorded once (svix-id is unique), and folded into
 * the send row: delivered, opened, clicked, bounced, complained, delayed.
 * A hard bounce or a spam complaint stops all future mail to that address.
 * Redelivery of an event we already have answers 200 and changes nothing.
 */
import { NextRequest, NextResponse } from "next/server";
import { Prisma, type NewsletterSendStatus } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { verifyWebhookSignature } from "@/lib/newsletter/webhook-signature";

export const dynamic = "force-dynamic";

type ResendEvent = {
  type?: string;
  created_at?: string;
  data?: {
    email_id?: string;
    created_at?: string;
    click?: { link?: string; timestamp?: string };
    bounce?: { type?: string; subType?: string; message?: string };
  };
};

const TYPES: Record<string, string> = {
  "email.sent": "sent",
  "email.delivered": "delivered",
  "email.delivery_delayed": "delayed",
  "email.bounced": "bounced",
  "email.complained": "complained",
  "email.opened": "opened",
  "email.clicked": "clicked",
};

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return json({ error: "Webhook secret not configured" }, 503);
  const prisma = getPrisma();
  if (!prisma) return json({ error: "Database not configured" }, 503);

  const raw = await req.text();
  const svixId = req.headers.get("svix-id");
  const check = verifyWebhookSignature(
    secret,
    { id: svixId, timestamp: req.headers.get("svix-timestamp"), signature: req.headers.get("svix-signature") },
    raw
  );
  if (!check.ok) return json({ error: check.reason }, 401);

  let event: ResendEvent;
  try {
    event = JSON.parse(raw) as ResendEvent;
  } catch {
    return json({ error: "Body is not JSON" }, 400);
  }
  const type = event.type ? TYPES[event.type] : undefined;
  const providerId = event.data?.email_id;
  if (!type || !providerId) return json({ ignored: true });

  const send = await prisma.newsletterSend.findUnique({
    where: { providerId },
    select: { id: true, newsletterId: true, subscriberId: true, kind: true },
  });
  if (!send) return json({ ignored: true }); // a transactional email, or someone else's

  const at = new Date(event.data?.click?.timestamp ?? event.data?.created_at ?? event.created_at ?? Date.now());
  const occurredAt = Number.isNaN(at.getTime()) ? new Date() : at;
  const url = type === "clicked" ? event.data?.click?.link?.slice(0, 2000) ?? null : null;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.newsletterEvent.create({
        data: { newsletterId: send.newsletterId, sendId: send.id, type, url, providerEventId: svixId, occurredAt },
      });
      const current = await tx.newsletterSend.findUniqueOrThrow({
        where: { id: send.id },
        select: { status: true, deliveredAt: true, openedAt: true, clickedAt: true },
      });
      const data = sendUpdate(type, current, occurredAt);
      if (data) await tx.newsletterSend.update({ where: { id: send.id }, data });

      const permanentBounce = type === "bounced" && (event.data?.bounce?.type ?? "Permanent") !== "Transient";
      if (send.kind === "CAMPAIGN" && send.subscriberId && (permanentBounce || type === "complained")) {
        await tx.emailSubscriber.updateMany({
          where: { id: send.subscriberId, status: "SUBSCRIBED" },
          data: { status: type === "complained" ? "COMPLAINED" : "BOUNCED", unsubscribedAt: occurredAt },
        });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return json({ duplicate: true });
    console.error("[webhooks/resend]", e);
    return json({ error: "Couldn't record the event" }, 500); // Svix retries
  }
  return json({ ok: true });
}

const DELIVERABLE: NewsletterSendStatus[] = ["SENDING", "SENT", "DELAYED"];

type Current = { status: NewsletterSendStatus; deliveredAt: Date | null; openedAt: Date | null; clickedAt: Date | null };

/** First-time timestamps are kept (first open, first click); counts add up every hit. */
function sendUpdate(type: string, c: Current, at: Date): Prisma.NewsletterSendUpdateInput | null {
  const delivered = DELIVERABLE.includes(c.status) ? { status: "DELIVERED" as const } : {};
  const firstDelivery = c.deliveredAt ? {} : { deliveredAt: at };
  switch (type) {
    case "delivered":
      return { ...delivered, ...firstDelivery };
    case "delayed":
      return c.status === "SENT" ? { status: "DELAYED" } : null;
    case "bounced":
      return { status: "BOUNCED", bouncedAt: at };
    case "complained":
      return { status: "COMPLAINED", complainedAt: at };
    case "opened":
      return { ...delivered, ...firstDelivery, openCount: { increment: 1 }, ...(c.openedAt ? {} : { openedAt: at }) };
    case "clicked":
      // A click proves the email was opened, even when the open pixel was blocked.
      return {
        ...delivered,
        ...firstDelivery,
        clickCount: { increment: 1 },
        ...(c.clickedAt ? {} : { clickedAt: at }),
        ...(c.openedAt ? {} : { openedAt: at }),
      };
    default:
      return null;
  }
}
