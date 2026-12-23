/**
 * One way to send a transactional email: once per dedupe key, never blocking the
 * request that caused it, with the outcome kept so the daily job can retry.
 *
 * It sends through the same SMTP mailbox as sign-in codes (SMTP_USER). To move to
 * another provider later, only `deliver` changes. Sign-in codes don't go through
 * here, so they are never queued behind other mail.
 *
 * If the EmailMessage table isn't in the database yet, mail still goes out, just
 * without the record (so without retries).
 */
import type { PrismaClient } from "@prisma/client";
import { deliver } from "./transport";

export type Outgoing = {
  /** Same key, same email: a second call never sends it twice. */
  dedupeKey: string;
  kind: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  bookingId?: string | null;
};

const MAX_ATTEMPTS = 5;
const tableMissing = (e: unknown) => (e as { code?: string })?.code === "P2021";
const short = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

/** Records and sends. Returns true when it was sent (now or before). */
export async function sendOnce(prisma: PrismaClient | null, mail: Outgoing): Promise<boolean> {
  if (!prisma) return deliver(mail).then(() => true, () => false);
  let row: { id: string; status: string; attempts: number } | null = null;
  try {
    row = await prisma.emailMessage.upsert({
      where: { dedupeKey: mail.dedupeKey },
      create: { dedupeKey: mail.dedupeKey, kind: mail.kind, toEmail: mail.to, subject: mail.subject, html: mail.html, text: mail.text, bookingId: mail.bookingId ?? null },
      update: {},
      select: { id: true, status: true, attempts: true },
    });
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return deliver(mail).then(() => true, (err) => (console.error(`[mail] ${mail.kind} failed`, short(err)), false));
  }
  if (row.status === "SENT") return true;
  // Claim the attempt, so two calls at once can't both send.
  const claimed = await prisma.emailMessage.updateMany({ where: { id: row.id, status: row.status, attempts: row.attempts }, data: { attempts: { increment: 1 }, status: "QUEUED" } });
  if (!claimed.count) return false;
  try {
    await deliver(mail);
    await prisma.emailMessage.update({ where: { id: row.id }, data: { status: "SENT", sentAt: new Date(), lastError: null } });
    return true;
  } catch (e) {
    console.error(`[mail] ${mail.kind} failed`, short(e));
    await prisma.emailMessage.update({ where: { id: row.id }, data: { status: "FAILED", lastError: short(e) } });
    return false;
  }
}

/** Daily: try failed emails again (up to 5 tries, for 3 days), and delete records after 90 days. */
export async function retryFailedEmails(prisma: PrismaClient, now = new Date()) {
  try {
    const due = await prisma.emailMessage.findMany({
      where: { status: { in: ["FAILED", "QUEUED"] }, attempts: { lt: MAX_ATTEMPTS }, createdAt: { gt: new Date(now.getTime() - 3 * 86_400_000) }, updatedAt: { lt: new Date(now.getTime() - 10 * 60_000) } },
      take: 50,
      orderBy: { createdAt: "asc" },
    });
    let sent = 0;
    for (const m of due) {
      if (await sendOnce(prisma, { dedupeKey: m.dedupeKey, kind: m.kind, to: m.toEmail, subject: m.subject, html: m.html, text: m.text, bookingId: m.bookingId })) sent++;
    }
    const purged = await prisma.emailMessage.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 90 * 86_400_000) } } });
    return { retried: due.length, sent, purged: purged.count };
  } catch (e) {
    if (tableMissing(e)) return { retried: 0, sent: 0, purged: 0, reason: "Email log table not added yet." };
    throw e;
  }
}
