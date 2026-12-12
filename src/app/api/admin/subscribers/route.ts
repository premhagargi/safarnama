/**
 * GET  /api/admin/subscribers   List (paginated; status, q).
 * POST /api/admin/subscribers   Add people who asked for our letters.
 *   { people: [{ email, name? }], consentNote: string, consent: true }
 *   Up to 2,000 at once. Someone who unsubscribed, bounced or complained is
 *   never re-added by an import. Idempotency-Key required.
 */
import { NextRequest } from "next/server";
import type { Prisma, SubscriberStatus } from "@prisma/client";
import { ok, err, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { isEmail } from "@/lib/newsletter/admin";
import { newUnsubscribeToken } from "@/lib/newsletter/tokens";

export const dynamic = "force-dynamic";

const STATUSES: readonly SubscriberStatus[] = ["SUBSCRIBED", "UNSUBSCRIBED", "BOUNCED", "COMPLAINED"];
const MAX_IMPORT = 2000;

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const status = pickEnum(sp.get("status"), STATUSES);
    const q = sp.get("q")?.trim().slice(0, 100);
    const where: Prisma.EmailSubscriberWhereInput = {
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {}),
    };
    const [total, rows, grouped] = await Promise.all([
      prisma.emailSubscriber.count({ where }),
      prisma.emailSubscriber.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          name: true,
          status: true,
          source: true,
          consentAt: true,
          consentNote: true,
          unsubscribedAt: true,
          userId: true,
          createdAt: true,
        },
      }),
      prisma.emailSubscriber.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return ok({
      subscribers: rows.map((r) => ({
        ...r,
        consentAt: r.consentAt?.toISOString() ?? null,
        unsubscribedAt: r.unsubscribedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      counts: Object.fromEntries(STATUSES.map((s) => [s, grouped.find((g) => g.status === s)?._count._all ?? 0])),
      ...pageMeta(total, page, limit),
    });
  } catch (e) {
    console.error("[admin/subscribers GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load subscribers"));
  }
}

type Person = { email: string; name: string | null };

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const body = (await req.json().catch(() => null)) as { people?: unknown; consent?: unknown; consentNote?: unknown } | null;
  if (!body) return err("Send a JSON body", 400);
  if (body.consent !== true) return err("Only add people who asked to get our emails", 422, "NO_CONSENT");
  const note = typeof body.consentNote === "string" ? body.consentNote.trim().slice(0, 200) : "";
  if (!note) return err("Say how they asked, for example \"Signed up at the Pune meetup\"", 400);
  if (!Array.isArray(body.people) || body.people.length === 0) return err("Add at least one person", 400);
  if (body.people.length > MAX_IMPORT) return err(`Add up to ${MAX_IMPORT.toLocaleString("en-IN")} people at a time`, 400);

  const people = new Map<string, Person>();
  const invalid: string[] = [];
  for (const p of body.people as Array<{ email?: unknown; name?: unknown }>) {
    const email = typeof p?.email === "string" ? p.email.trim().toLowerCase() : "";
    if (!isEmail(email)) {
      invalid.push(String(p?.email ?? "").slice(0, 80));
      continue;
    }
    const name = typeof p.name === "string" && p.name.trim() ? p.name.trim().slice(0, 120) : null;
    people.set(email, { email, name });
  }
  if (people.size === 0) return err("None of those are email addresses", 400);

  return withIdempotency(
    { prisma, scope: "admin.subscribers.add", key: readIdempotencyKey(req.headers), userId: admin.id, body, required: true },
    async () => {
      try {
        const emails = [...people.keys()];
        const [existing, users] = await Promise.all([
          prisma.emailSubscriber.findMany({ where: { email: { in: emails } }, select: { email: true, status: true } }),
          prisma.user.findMany({ where: { email: { in: emails, mode: "insensitive" } }, select: { id: true, email: true } }),
        ]);
        const known = new Map(existing.map((e) => [e.email, e.status]));
        const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));
        const linkedUsers = new Set(
          (await prisma.emailSubscriber.findMany({ where: { userId: { in: users.map((u) => u.id) } }, select: { userId: true } })).map(
            (s) => s.userId
          )
        );
        const now = new Date();
        const fresh = [...people.values()].filter((p) => !known.has(p.email));
        const res = await prisma.emailSubscriber.createMany({
          data: fresh.map((p) => {
            const userId = userByEmail.get(p.email);
            return {
              email: p.email,
              name: p.name,
              userId: userId && !linkedUsers.has(userId) ? userId : null,
              status: "SUBSCRIBED" as const,
              source: people.size > 1 ? "import" : "manual",
              consentAt: now,
              consentNote: `${note} (added by ${admin.email})`,
              unsubscribeToken: newUnsubscribeToken(),
            };
          }),
          skipDuplicates: true,
        });
        const notReAdded = existing.filter((e) => e.status !== "SUBSCRIBED").length;
        return ok(
          {
            added: res.count,
            alreadySubscribed: existing.filter((e) => e.status === "SUBSCRIBED").length,
            notReAdded,
            invalid: invalid.slice(0, 20),
            invalidCount: invalid.length,
          },
          201
        );
      } catch (e) {
        console.error("[admin/subscribers POST]", e);
        return serverError(publicErrorMessage(e, "Couldn't add subscribers"));
      }
    }
  );
}
