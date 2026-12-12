/**
 * GET  /api/webhooks/whatsapp   Meta's one-time subscription check.
 * POST /api/webhooks/whatsapp   Delivery receipts and STOP/START replies.
 * Unsigned or wrongly signed posts are refused; nothing is read from them.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { applyWhatsAppWebhook, verifyMetaSignature } from "@/lib/whatsapp/webhook";

export const dynamic = "force-dynamic";

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  const token = q.get("hub.verify_token") ?? "";
  const challenge = q.get("hub.challenge") ?? "";
  if (q.get("hub.mode") === "subscribe" && expected && sameText(token, expected) && /^[\w-]{1,200}$/.test(challenge)) {
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const raw = await req.text();
  if (!verifyMetaSignature(secret, req.headers.get("x-hub-signature-256"), raw)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const prisma = getPrisma();
  if (!prisma) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  try {
    const result = await applyWhatsAppWebhook(prisma, payload);
    return NextResponse.json({ received: true, ...result });
  } catch (e) {
    console.error("[webhooks/whatsapp]", e);
    // 500 so Meta retries; the updates are idempotent.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
