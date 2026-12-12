/**
 * Shapes the CRM reads, and the stats it shows, for newsletters.
 * Server-only (Prisma); the client types live in src/components/admin/newsletters/types.ts.
 */
import type { Newsletter, NewsletterStatus, PrismaClient } from "@prisma/client";
import { parseBlocks } from "./blocks";
import { checkReadiness } from "./dispatch";

export const NEWSLETTER_STATUSES: readonly NewsletterStatus[] = ["DRAFT", "SCHEDULED", "SENDING", "SENT", "ARCHIVED"];

export type SendStats = {
  recipients: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  unsubscribed: number;
  failed: number;
  pending: number;
};

const EMPTY: SendStats = { recipients: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, complained: 0, unsubscribed: 0, failed: 0, pending: 0 };

type StatRow = {
  newsletterId: string;
  recipients: bigint;
  delivered: bigint;
  opened: bigint;
  clicked: bigint;
  bounced: bigint;
  complained: bigint;
  unsubscribed: bigint;
  failed: bigint;
  pending: bigint;
};

/** Campaign stats for many newsletters in one query. Opens and clicks count people, not hits. */
export async function campaignStats(prisma: PrismaClient, ids: string[]): Promise<Map<string, SendStats>> {
  const out = new Map<string, SendStats>();
  if (ids.length === 0) return out;
  const rows = await prisma.$queryRaw<StatRow[]>`
    SELECT "newsletterId",
           COUNT(*) FILTER (WHERE "status" <> 'SKIPPED')                                  AS recipients,
           COUNT(*) FILTER (WHERE "deliveredAt" IS NOT NULL OR "openedAt" IS NOT NULL
                              OR "clickedAt" IS NOT NULL)                                 AS delivered,
           COUNT("openedAt")                                                             AS opened,
           COUNT("clickedAt")                                                            AS clicked,
           COUNT(*) FILTER (WHERE "status" = 'BOUNCED')                                  AS bounced,
           COUNT(*) FILTER (WHERE "status" = 'COMPLAINED')                               AS complained,
           COUNT("unsubscribedAt")                                                       AS unsubscribed,
           COUNT(*) FILTER (WHERE "status" = 'FAILED')                                   AS failed,
           COUNT(*) FILTER (WHERE "status" IN ('QUEUED', 'SENDING'))                     AS pending
      FROM "NewsletterSend"
     WHERE "newsletterId" = ANY(${ids}::text[]) AND "kind" = 'CAMPAIGN'
     GROUP BY "newsletterId"`;
  for (const r of rows) {
    out.set(r.newsletterId, {
      recipients: Number(r.recipients),
      delivered: Number(r.delivered),
      opened: Number(r.opened),
      clicked: Number(r.clicked),
      bounced: Number(r.bounced),
      complained: Number(r.complained),
      unsubscribed: Number(r.unsubscribed),
      failed: Number(r.failed),
      pending: Number(r.pending),
    });
  }
  return out;
}

export function statsFor(map: Map<string, SendStats>, id: string): SendStats {
  return map.get(id) ?? EMPTY;
}

export function toListItem(n: Newsletter, stats: SendStats) {
  return {
    id: n.id,
    name: n.name,
    subject: n.subject,
    status: n.status,
    audience: n.audience,
    scheduledAt: n.scheduledAt?.toISOString() ?? null,
    sentAt: n.sentAt?.toISOString() ?? null,
    sendMode: n.sendMode,
    updatedAt: n.updatedAt.toISOString(),
    createdAt: n.createdAt.toISOString(),
    archivedFrom: n.archivedFrom,
    stats,
  };
}

export function toDetail(n: Newsletter) {
  const { blocks } = parseBlocks(n.blocks);
  return {
    id: n.id,
    name: n.name,
    subject: n.subject,
    preheader: n.preheader,
    blocks,
    audience: n.audience,
    status: n.status,
    version: n.version,
    scheduledAt: n.scheduledAt?.toISOString() ?? null,
    sendStartedAt: n.sendStartedAt?.toISOString() ?? null,
    sentAt: n.sentAt?.toISOString() ?? null,
    recipientCount: n.recipientCount,
    sendMode: n.sendMode,
    archivedFrom: n.archivedFrom,
    updatedAt: n.updatedAt.toISOString(),
    createdAt: n.createdAt.toISOString(),
    issues: checkReadiness(n).issues,
  };
}

export const isEditable = (s: NewsletterStatus) => s === "DRAFT" || s === "SCHEDULED";

const EMAIL = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,24}$/i;
export function isEmail(v: unknown): v is string {
  return typeof v === "string" && v.length <= 254 && EMAIL.test(v.trim());
}
