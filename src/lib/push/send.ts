/**
 * Sends a notification to a guest's phones, once.
 *
 * It keeps the outbox rules the emails follow (src/lib/mail/outbox.ts): one row
 * a dedupe key, never in the way of the request that caused it, and the daily
 * job finishes what didn't go. Nothing is written for a guest with no phone
 * signed in, or who switched that kind off.
 *
 * It goes through Expo's push service, which hands it to Apple and Google.
 * PUSH_ACCESS_TOKEN is only needed once push security is switched on at Expo.
 * If the tables aren't in the database yet, this does nothing.
 */
import type { PrismaClient } from "@prisma/client";
import { DEFAULTS, isAppPath, isNight, morningAfter, pick, type AtNight, type Kind } from "./rules";
import type { Words } from "./words";

const SERVICE = () => process.env.PUSH_SERVICE_URL ?? "https://exp.host/--/api/v2/push";
const BATCH = 100;
const MAX_ATTEMPTS = 4;
const DAY_MS = 86_400_000;

export const noTable = (e: unknown) => (e as { code?: string } | null)?.code === "P2021";

export interface Note {
  /** Same key, same notification: a second call never sends it twice. */
  key: string;
  kind: Kind;
  userId: string;
  words: [Words, ...Words[]];
  /** The screen it opens. */
  path: string;
  atNight: AtNight;
  /** A full https address. */
  image?: string;
}
export type Outcome = "sent" | "held" | "already" | "off" | "no-phone" | "dropped" | "failed" | "not-set-up";

export async function choicesOf(prisma: PrismaClient, userId: string): Promise<Record<Kind, boolean>> {
  const row = await prisma.pushChoices.findUnique({ where: { userId } });
  if (!row) return { ...DEFAULTS };
  const { bookings, refunds, documents, travel, help, looked } = row;
  return { bookings, refunds, documents, travel, help, looked };
}

/** A phone unused for 90 days has been signed out, even if it never said so. */
const signedIn = (userId: string, now = new Date()) => ({ userId, session: { expiresAt: { gt: now } } });

export async function notify(prisma: PrismaClient, n: Note, now = new Date()): Promise<Outcome> {
  if (!isAppPath(n.path)) throw new Error(`Not a screen of the app: ${n.path}`);
  try {
    if (!(await choicesOf(prisma, n.userId))[n.kind]) return "off";
    if ((await prisma.pushDevice.count({ where: signedIn(n.userId, now) })) === 0) return "no-phone";
    const night = isNight(now);
    if (night && n.atNight === "drop") return "dropped";
    const words = pick(n.words, n.key);
    const made = await prisma.pushMessage.createMany({
      data: [
        {
          dedupeKey: n.key,
          kind: n.kind,
          userId: n.userId,
          title: words.title,
          body: words.body,
          path: n.path,
          image: n.image ?? null,
          hush: night && n.atNight === "hush",
          notBefore: night && n.atNight === "wait" ? morningAfter(now) : now,
        },
      ],
      skipDuplicates: true,
    });
    if (made.count === 0) return "already";
    if (night && n.atNight === "wait") return "held";
    return (await deliver(prisma, n.key)) ? "sent" : "failed";
  } catch (e) {
    if (noTable(e)) return "not-set-up";
    throw e;
  }
}

interface Ticket {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const token = process.env.PUSH_ACCESS_TOKEN;
  const res = await fetch(`${SERVICE()}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Push service answered ${res.status}`);
  return ((await res.json()) as { data: T }).data;
}

async function deliver(prisma: PrismaClient, dedupeKey: string): Promise<boolean> {
  const row = await prisma.pushMessage.findUnique({ where: { dedupeKey } });
  if (!row || row.status === "SENT") return !!row;
  // Claim the attempt, so two runs at once can't both send.
  const claimed = await prisma.pushMessage.updateMany({ where: { id: row.id, status: { not: "SENT" }, attempts: row.attempts }, data: { attempts: { increment: 1 } } });
  if (!claimed.count) return false;
  const phones = await prisma.pushDevice.findMany({ where: signedIn(row.userId), select: { token: true }, take: BATCH });
  try {
    const tickets = phones.length
      ? await post<Ticket[]>(
          "/send",
          phones.map(({ token }) => ({
            to: token,
            title: row.title,
            body: row.body,
            data: { path: row.path, kind: row.kind },
            // The phone replaces one it already shows with the same id, so a retry can't show twice.
            collapseId: row.id,
            tag: row.id,
            channelId: row.hush ? "hush" : row.kind,
            ...(row.hush ? { interruptionLevel: "passive" } : { sound: "default" }),
            priority: row.kind === "looked" ? "normal" : "high",
            // News that arrives a week late, when a phone comes back on, is no news.
            ttl: row.kind === "looked" ? 12 * 3600 : 2 * 86_400,
            ...(row.kind === "looked" ? { categoryId: "looked" } : {}),
            ...(row.image ? { richContent: { image: row.image } } : {}),
          }))
        )
      : [];
    await forgetPhones(prisma, phones.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered").map((p) => p.token));
    const good = tickets.flatMap((t, i) => (t.status === "ok" && t.id && phones[i] ? [{ id: t.id, token: phones[i].token }] : []));
    if (phones.length > 0 && good.length === 0) throw new Error(tickets[0]?.message ?? "No phone took it");
    await prisma.pushMessage.update({ where: { id: row.id }, data: { status: "SENT", sentAt: new Date(), tickets: good, lastError: null } });
    return true;
  } catch (e) {
    const why = (e instanceof Error ? e.message : String(e)).slice(0, 200).replace(/ExponentPushToken\[[^\]]*\]/g, "a phone");
    console.error(`[push] ${row.kind} failed`, why);
    await prisma.pushMessage.update({ where: { id: row.id }, data: { status: "FAILED", lastError: why } });
    return false;
  }
}

const forgetPhones = (prisma: PrismaClient, tokens: string[]) => (tokens.length ? prisma.pushDevice.deleteMany({ where: { token: { in: tokens } } }) : null);

/** Daily: send what waited for morning, try failures again for a day, learn which phones deleted the app, and clear records after 90 days. */
export async function tidyPush(prisma: PrismaClient, now = new Date()) {
  const run = { sent: 0, failed: 0, phonesGone: 0, purged: 0 };
  try {
    const due = await prisma.pushMessage.findMany({
      where: { status: { in: ["QUEUED", "FAILED"] }, attempts: { lt: MAX_ATTEMPTS }, notBefore: { lte: now, gt: new Date(now.getTime() - DAY_MS) } },
      select: { dedupeKey: true, kind: true, userId: true },
      take: 200,
      orderBy: { createdAt: "asc" },
    });
    for (const m of due) {
      // They may have switched it off, or signed out, since it was written.
      if (!(await choicesOf(prisma, m.userId))[m.kind as Kind]) continue;
      if (await deliver(prisma, m.dedupeKey)) run.sent++;
      else run.failed++;
    }
    // Apple and Google answer later; Expo keeps their answers for a day.
    const sent = await prisma.pushMessage.findMany({ where: { status: "SENT", sentAt: { gt: new Date(now.getTime() - DAY_MS), lt: new Date(now.getTime() - 15 * 60_000) } }, select: { tickets: true }, take: 500 });
    const tokenOf = new Map(sent.flatMap((m) => (m.tickets as { id: string; token: string }[] | null) ?? []).map((t) => [t.id, t.token]));
    const ids = [...tokenOf.keys()];
    for (let i = 0; i < ids.length; i += 1000) {
      const answers = await post<Record<string, Ticket>>("/getReceipts", { ids: ids.slice(i, i + 1000) }).catch(() => ({}) as Record<string, Ticket>);
      const gone = Object.entries(answers).flatMap(([id, a]) => (a.details?.error === "DeviceNotRegistered" ? [tokenOf.get(id) ?? ""] : []));
      run.phonesGone += (await forgetPhones(prisma, gone))?.count ?? 0;
    }
    run.purged = (await prisma.pushMessage.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 90 * DAY_MS) } } })).count;
    return run;
  } catch (e) {
    if (noTable(e)) return { ...run, reason: "Notification tables not added yet." };
    throw e;
  }
}
