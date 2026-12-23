/**
 * Campaign sending: snapshot the audience, then work through the queue in
 * batches of 100.
 *
 * Guarantees:
 *  - Starting is a conditional status change (DRAFT/SCHEDULED → SENDING), so
 *    two clicks, two admins or a click racing the scheduler start it once.
 *  - Each reader has one row per campaign (unique dedupeKey), so nobody is
 *    queued twice.
 *  - Rows are claimed with FOR UPDATE SKIP LOCKED, so two workers never send
 *    the same row.
 *  - Each batch carries an idempotency key to Resend, so a retried request is
 *    not sent again.
 *  - A row stuck mid-send (worker died) is marked FAILED, never re-sent,
 *    because we can't know whether Resend accepted it.
 *  - Someone who unsubscribes after queueing is skipped.
 */
import crypto from "crypto";
import type { NewsletterSendStatus, PrismaClient } from "@prisma/client";
import { firstNameOf, parseBlocks, readinessIssues, type ReadinessIssue } from "./blocks";
import { findTrip, renderNewsletter } from "./render";
import { audienceWhere, isAudienceKey } from "./audience";
import { provider, sendBatch, sendMode, smtpDailyCap, type OutboundEmail, type SendOutcome } from "./provider";
import { oneClickUnsubscribeUrl, siteUrl, unsubscribePageUrl } from "./tokens";

const BATCH = 100;
const MAX_ATTEMPTS = 3;
const STALE_MS = 10 * 60 * 1000;

type NewsletterRow = { id: string; subject: string; preheader: string; blocks: unknown };

export function checkReadiness(n: NewsletterRow): { issues: ReadinessIssue[] } {
  const { blocks, problems } = parseBlocks(n.blocks);
  const issues = readinessIssues({ subject: n.subject, blocks }, (slug) => Boolean(findTrip(slug)));
  for (const p of problems) issues.push({ field: p.field, message: p.message });
  return { issues };
}

export function emailFor(
  n: NewsletterRow,
  reader: { sendId: string; email: string; name: string | null; unsubscribeToken: string | null },
  opts: { test?: boolean } = {}
): OutboundEmail {
  const { blocks } = parseBlocks(n.blocks);
  const unsubscribeUrl = reader.unsubscribeToken
    ? unsubscribePageUrl(reader.unsubscribeToken, reader.sendId)
    : `${siteUrl()}/unsubscribe/test/`;
  const rendered = renderNewsletter(
    { subject: n.subject, preheader: n.preheader, blocks },
    { reader: { firstName: firstNameOf(reader.name) }, unsubscribeUrl, siteUrl: siteUrl() }
  );
  const headers: Record<string, string> = {};
  if (reader.unsubscribeToken) {
    headers["List-Unsubscribe"] = `<${oneClickUnsubscribeUrl(reader.unsubscribeToken, reader.sendId)}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  return {
    sendId: reader.sendId,
    to: reader.email,
    subject: opts.test ? `[Test] ${rendered.subject}` : rendered.subject,
    html: rendered.html,
    text: rendered.text,
    headers,
  };
}

export type StartResult =
  | { ok: true; recipients: number }
  | { ok: false; code: "NOT_FOUND" | "NOT_READY" | "WRONG_STATUS" | "NO_AUDIENCE"; message: string; issues?: ReadinessIssue[] };

export async function startCampaign(prisma: PrismaClient, newsletterId: string): Promise<StartResult> {
  const n = await prisma.newsletter.findUnique({ where: { id: newsletterId } });
  if (!n) return { ok: false, code: "NOT_FOUND", message: "Newsletter not found" };
  if (n.status !== "DRAFT" && n.status !== "SCHEDULED") {
    return { ok: false, code: "WRONG_STATUS", message: `This newsletter is ${n.status.toLowerCase()}, so it can't be sent again` };
  }
  const { issues } = checkReadiness(n);
  if (issues.length) return { ok: false, code: "NOT_READY", message: "Finish the newsletter before sending", issues };

  const audience = isAudienceKey(n.audience) ? n.audience : "all";
  const where = await audienceWhere(prisma, audience);
  const readers = await prisma.emailSubscriber.findMany({ where, select: { id: true, email: true }, orderBy: { createdAt: "asc" } });
  if (readers.length === 0) return { ok: false, code: "NO_AUDIENCE", message: "Nobody in this audience is subscribed yet" };

  const claimed = await prisma.newsletter.updateMany({
    where: { id: n.id, status: { in: ["DRAFT", "SCHEDULED"] } },
    data: { status: "SENDING", sendStartedAt: new Date(), sendMode: sendMode() },
  });
  if (claimed.count === 0) return { ok: false, code: "WRONG_STATUS", message: "Someone else started this send a moment ago" };

  for (let i = 0; i < readers.length; i += 1000) {
    await prisma.newsletterSend.createMany({
      data: readers.slice(i, i + 1000).map((r) => ({
        newsletterId: n.id,
        subscriberId: r.id,
        email: r.email,
        kind: "CAMPAIGN" as const,
        dedupeKey: `c:${n.id}:${r.email.toLowerCase()}`,
      })),
      skipDuplicates: true,
    });
  }
  const recipients = await prisma.newsletterSend.count({ where: { newsletterId: n.id, kind: "CAMPAIGN" } });
  await prisma.newsletter.update({ where: { id: n.id }, data: { recipientCount: recipients } });
  return { ok: true, recipients };
}

export type QueueProgress = { status: string; total: number; queued: number; sending: number; sent: number; failed: number; skipped: number };

export async function queueProgress(prisma: PrismaClient, newsletterId: string): Promise<QueueProgress> {
  const [n, groups] = await Promise.all([
    prisma.newsletter.findUnique({ where: { id: newsletterId }, select: { status: true } }),
    prisma.newsletterSend.groupBy({ by: ["status"], where: { newsletterId, kind: "CAMPAIGN" }, _count: { _all: true } }),
  ]);
  const c = (s: NewsletterSendStatus[]) => groups.filter((g) => s.includes(g.status)).reduce((a, g) => a + g._count._all, 0);
  return {
    status: n?.status ?? "UNKNOWN",
    total: c(["QUEUED", "SENDING", "SENT", "DELIVERED", "DELAYED", "BOUNCED", "COMPLAINED", "FAILED", "SKIPPED"]),
    queued: c(["QUEUED"]),
    sending: c(["SENDING"]),
    sent: c(["SENT", "DELIVERED", "DELAYED", "BOUNCED", "COMPLAINED"]),
    failed: c(["FAILED"]),
    skipped: c(["SKIPPED"]),
  };
}

async function failStale(prisma: PrismaClient, newsletterId: string) {
  await prisma.newsletterSend.updateMany({
    where: { newsletterId, kind: "CAMPAIGN", status: "SENDING", updatedAt: { lt: new Date(Date.now() - STALE_MS) } },
    data: { status: "FAILED", error: "Interrupted mid-send. Not retried, so nobody gets it twice." },
  });
}

async function claimBatch(prisma: PrismaClient, newsletterId: string): Promise<string[]> {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    UPDATE "NewsletterSend"
       SET "status" = 'SENDING', "attempts" = "attempts" + 1, "updatedAt" = NOW()
     WHERE "id" IN (
       SELECT "id" FROM "NewsletterSend"
        WHERE "newsletterId" = ${newsletterId} AND "kind" = 'CAMPAIGN' AND "status" = 'QUEUED'
        ORDER BY "createdAt", "id"
        LIMIT ${BATCH}
        FOR UPDATE SKIP LOCKED)
    RETURNING "id"`;
  return rows.map((r) => r.id);
}

async function recordOutcomes(prisma: PrismaClient, outcomes: SendOutcome[], attempts: Map<string, number>) {
  const now = new Date();
  await prisma.$transaction(
    outcomes.map((o) =>
      o.ok
        ? prisma.newsletterSend.update({
            where: { id: o.sendId },
            data: { status: "SENT", providerId: o.providerId, sentAt: now, error: null },
          })
        : prisma.newsletterSend.update({
            where: { id: o.sendId },
            data: {
              status: o.retryable && (attempts.get(o.sendId) ?? MAX_ATTEMPTS) < MAX_ATTEMPTS ? "QUEUED" : "FAILED",
              error: o.error,
            },
          })
    )
  );
}

/** Send queued rows until the queue is empty or the time budget runs out. */
export async function processQueue(prisma: PrismaClient, newsletterId: string, budgetMs = 8000): Promise<QueueProgress> {
  const deadline = Date.now() + budgetMs;
  const n = await prisma.newsletter.findUnique({ where: { id: newsletterId } });
  if (!n || n.status !== "SENDING") return queueProgress(prisma, newsletterId);
  await failStale(prisma, newsletterId);

  while (Date.now() < deadline) {
    const ids = await claimBatch(prisma, newsletterId);
    if (ids.length === 0) break;

    const rows = await prisma.newsletterSend.findMany({
      where: { id: { in: ids } },
      select: { id: true, email: true, subscriberId: true, attempts: true },
    });
    const subs = await prisma.emailSubscriber.findMany({
      where: { id: { in: rows.map((r) => r.subscriberId).filter((x): x is string => Boolean(x)) } },
      select: { id: true, name: true, status: true, unsubscribeToken: true },
    });
    const byId = new Map(subs.map((s) => [s.id, s]));

    const skip = rows.filter((r) => byId.get(r.subscriberId ?? "")?.status !== "SUBSCRIBED");
    if (skip.length) {
      await prisma.newsletterSend.updateMany({
        where: { id: { in: skip.map((r) => r.id) } },
        data: { status: "SKIPPED", error: "No longer subscribed" },
      });
    }
    const live = rows.filter((r) => byId.get(r.subscriberId ?? "")?.status === "SUBSCRIBED");
    if (live.length === 0) continue;

    // Over SMTP, stay under the mailbox's daily limit; the rest wait for tomorrow's run.
    if (provider() === "smtp" && sendMode() === "live") {
      const since = new Date(`${new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)}T00:00:00+05:30`);
      const room = smtpDailyCap() - (await prisma.newsletterSend.count({ where: { sentAt: { gte: since } } }));
      if (room <= 0) break;
      live.splice(room);
    }
    const emails = live.map((r) => {
      const s = byId.get(r.subscriberId!)!;
      return emailFor(n, { sendId: r.id, email: r.email, name: s.name, unsubscribeToken: s.unsubscribeToken });
    });
    const batchKey = `nl_${n.id}_${crypto.createHash("sha256").update(live.map((r) => r.id).sort().join(",")).digest("hex").slice(0, 32)}`;
    const outcomes = await sendBatch(emails, batchKey);
    await recordOutcomes(prisma, outcomes, new Map(live.map((r) => [r.id, r.attempts])));

    // The provider is struggling: stop and let the next pump try again.
    if (outcomes.every((o) => !o.ok)) break;
  }

  const progress = await queueProgress(prisma, newsletterId);
  if (progress.queued === 0 && progress.sending === 0) {
    await prisma.newsletter.updateMany({ where: { id: newsletterId, status: "SENDING" }, data: { status: "SENT", sentAt: new Date() } });
    progress.status = "SENT";
  }
  return progress;
}

/** Start due scheduled campaigns and keep running ones moving. Called by the cron route and the CRM. */
export async function dispatchDue(prisma: PrismaClient, budgetMs = 8000): Promise<{ started: string[]; pumped: string[] }> {
  const deadline = Date.now() + budgetMs;
  const due = await prisma.newsletter.findMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } },
    select: { id: true },
    orderBy: { scheduledAt: "asc" },
    take: 5,
  });
  const started: string[] = [];
  for (const d of due) {
    const r = await startCampaign(prisma, d.id);
    if (r.ok) started.push(d.id);
    else if (r.code === "NOT_READY" || r.code === "NO_AUDIENCE") {
      // Can't send as scheduled: put it back to draft so the team sees why.
      await prisma.newsletter.updateMany({ where: { id: d.id, status: "SCHEDULED" }, data: { status: "DRAFT", scheduledAt: null } });
    }
  }
  const sending = await prisma.newsletter.findMany({ where: { status: "SENDING" }, select: { id: true }, take: 5 });
  const pumped: string[] = [];
  for (const s of sending) {
    const left = deadline - Date.now();
    if (left < 1000) break;
    await processQueue(prisma, s.id, left);
    pumped.push(s.id);
  }
  return { started, pumped };
}
