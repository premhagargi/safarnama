/**
 * Meta's WhatsApp webhooks: delivery receipts for what we sent, and inbound
 * messages, of which we act only on STOP (opt out) and START (opt back in).
 * Meta signs the raw body: X-Hub-Signature-256 = "sha256=" + HMAC(app secret).
 */
import crypto from "crypto";
import type { PrismaClient, WhatsAppStatus } from "@prisma/client";
import { explainMetaError } from "./client";
import { recordOptIn, recordOptOut } from "./outbox";

export function verifyMetaSignature(appSecret: string, header: string | null, rawBody: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const given = Buffer.from(header.slice(7), "hex");
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody).digest();
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/** Test helper. */
export function signMetaBody(appSecret: string, rawBody: string): string {
  return `sha256=${crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
}

const STOP_WORDS = new Set(["stop", "unsubscribe", "stop all", "opt out", "optout", "cancel messages"]);
const START_WORDS = new Set(["start", "unstop", "subscribe"]);

type MetaStatus = {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
};
type MetaInbound = { from?: string; type?: string; text?: { body?: string }; button?: { text?: string } };
type MetaPayload = {
  object?: string;
  entry?: { changes?: { field?: string; value?: { statuses?: MetaStatus[]; messages?: MetaInbound[] } }[] }[];
};

/** Which current statuses a receipt may move a row out of, so a late "delivered" never undoes "read". */
const MAY_FOLLOW: Record<"sent" | "delivered" | "read" | "failed", WhatsAppStatus[]> = {
  sent: ["QUEUED"],
  delivered: ["QUEUED", "SENT"],
  read: ["QUEUED", "SENT", "DELIVERED"],
  failed: ["QUEUED", "SENT"],
};

export type WebhookOutcome = { receipts: number; optOuts: number; optIns: number };

export async function applyWhatsAppWebhook(db: PrismaClient, payload: unknown): Promise<WebhookOutcome> {
  const out: WebhookOutcome = { receipts: 0, optOuts: 0, optIns: 0 };
  const p = payload as MetaPayload;
  if (p?.object !== "whatsapp_business_account" || !Array.isArray(p.entry)) return out;

  for (const entry of p.entry) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};

      for (const s of value.statuses ?? []) {
        const kind = s.status as keyof typeof MAY_FOLLOW;
        if (!s.id || !(kind in MAY_FOLLOW)) continue;
        const at = s.timestamp && /^\d+$/.test(s.timestamp) ? new Date(Number(s.timestamp) * 1000) : new Date();
        const row = await db.whatsAppMessage.findUnique({ where: { waMessageId: s.id }, select: { template: true } });
        if (!row) continue;
        const e = s.errors?.[0];
        const data =
          kind === "sent"
            ? { status: "SENT" as const }
            : kind === "delivered"
              ? { status: "DELIVERED" as const, deliveredAt: at }
              : kind === "read"
                ? { status: "READ" as const, readAt: at }
                : {
                    status: "FAILED" as const,
                    failedAt: at,
                    errorCode: e?.code != null ? String(e.code) : "failed",
                    reason: explainMetaError(e?.code, row.template, e?.error_data?.details || e?.message || e?.title).reason,
                  };
        const res = await db.whatsAppMessage.updateMany({
          where: { waMessageId: s.id, status: { in: MAY_FOLLOW[kind] } },
          data,
        });
        out.receipts += res.count;
      }

      for (const m of value.messages ?? []) {
        if (!m.from) continue;
        const text = (m.text?.body ?? m.button?.text ?? "").trim().toLowerCase().replace(/[.!]+$/, "");
        if (STOP_WORDS.has(text)) {
          await recordOptOut(db, `+${m.from.replace(/\D/g, "")}`);
          out.optOuts += 1;
        } else if (START_WORDS.has(text)) {
          await recordOptIn(db, `+${m.from.replace(/\D/g, "")}`, "start");
          out.optIns += 1;
        }
      }
    }
  }
  return out;
}
