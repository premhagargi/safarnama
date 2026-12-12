/**
 * GET /api/admin/newsletters/[id]/report
 *   ?filter=all|delivered|opened|not-opened|clicked|bounced|complained|unsubscribed|failed|pending|skipped
 *   &q=email&page&limit
 * Totals, the first 48 hours by hour, the links people clicked, and every recipient.
 */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ok, notFound, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { campaignStats, statsFor } from "@/lib/newsletter/admin";

export const dynamic = "force-dynamic";

const FILTERS = [
  "all",
  "delivered",
  "opened",
  "not-opened",
  "clicked",
  "bounced",
  "complained",
  "unsubscribed",
  "failed",
  "pending",
  "skipped",
] as const;
type Filter = (typeof FILTERS)[number];

function filterWhere(f: Filter): Prisma.NewsletterSendWhereInput {
  switch (f) {
    case "all":
      return {};
    case "delivered":
      return { OR: [{ deliveredAt: { not: null } }, { openedAt: { not: null } }] };
    case "opened":
      return { openedAt: { not: null } };
    case "not-opened":
      return { deliveredAt: { not: null }, openedAt: null };
    case "clicked":
      return { clickedAt: { not: null } };
    case "bounced":
      return { status: "BOUNCED" };
    case "complained":
      return { status: "COMPLAINED" };
    case "unsubscribed":
      return { unsubscribedAt: { not: null } };
    case "failed":
      return { status: "FAILED" };
    case "pending":
      return { status: { in: ["QUEUED", "SENDING"] } };
    case "skipped":
      return { status: "SKIPPED" };
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const { id } = await params;
    const n = await prisma.newsletter.findUnique({ where: { id } });
    if (!n) return notFound("Newsletter not found");

    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const filter = pickEnum(sp.get("filter"), FILTERS) ?? "all";
    const q = sp.get("q")?.trim().slice(0, 100);
    const where: Prisma.NewsletterSendWhereInput = {
      newsletterId: id,
      kind: "CAMPAIGN",
      ...filterWhere(filter),
      ...(q ? { email: { contains: q, mode: "insensitive" } } : {}),
    };

    const start = n.sendStartedAt ?? n.sentAt ?? new Date();
    const end = new Date(start.getTime() + 48 * 3600 * 1000);

    const [stats, total, recipients, links, hours, tests] = await Promise.all([
      campaignStats(prisma, [id]),
      prisma.newsletterSend.count({ where }),
      prisma.newsletterSend.findMany({
        where,
        orderBy: [{ email: "asc" }, { id: "asc" }],
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          status: true,
          error: true,
          sentAt: true,
          deliveredAt: true,
          openedAt: true,
          clickedAt: true,
          bouncedAt: true,
          unsubscribedAt: true,
          openCount: true,
          clickCount: true,
        },
      }),
      prisma.$queryRaw<Array<{ url: string; people: bigint; clicks: bigint }>>`
        SELECT "url", COUNT(DISTINCT "sendId") AS people, COUNT(*) AS clicks
          FROM "NewsletterEvent"
         WHERE "newsletterId" = ${id} AND "type" = 'clicked' AND "url" IS NOT NULL
         GROUP BY "url" ORDER BY people DESC, clicks DESC LIMIT 20`,
      prisma.$queryRaw<Array<{ hour: Date; opens: bigint; clicks: bigint }>>`
        SELECT date_trunc('hour', "occurredAt") AS hour,
               COUNT(*) FILTER (WHERE "type" = 'opened')  AS opens,
               COUNT(*) FILTER (WHERE "type" = 'clicked') AS clicks
          FROM "NewsletterEvent"
         WHERE "newsletterId" = ${id} AND "occurredAt" >= ${start} AND "occurredAt" < ${end}
         GROUP BY 1 ORDER BY 1`,
      prisma.newsletterSend.findMany({
        where: { newsletterId: id, kind: "TEST" },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, email: true, status: true, error: true, createdAt: true },
      }),
    ]);

    return ok({
      newsletter: {
        id: n.id,
        name: n.name,
        subject: n.subject,
        status: n.status,
        sendMode: n.sendMode,
        sendStartedAt: n.sendStartedAt?.toISOString() ?? null,
        sentAt: n.sentAt?.toISOString() ?? null,
        recipientCount: n.recipientCount,
        audience: n.audience,
      },
      stats: statsFor(stats, id),
      links: links.map((l) => ({ url: l.url, people: Number(l.people), clicks: Number(l.clicks) })),
      hours: hours.map((h) => ({ hour: h.hour.toISOString(), opens: Number(h.opens), clicks: Number(h.clicks) })),
      tests: tests.map((t) => ({ ...t, createdAt: t.createdAt.toISOString() })),
      recipients: recipients.map((r) => ({
        ...r,
        sentAt: r.sentAt?.toISOString() ?? null,
        deliveredAt: r.deliveredAt?.toISOString() ?? null,
        openedAt: r.openedAt?.toISOString() ?? null,
        clickedAt: r.clickedAt?.toISOString() ?? null,
        bouncedAt: r.bouncedAt?.toISOString() ?? null,
        unsubscribedAt: r.unsubscribedAt?.toISOString() ?? null,
      })),
      filter,
      ...pageMeta(total, page, limit),
    });
  } catch (e) {
    console.error("[admin/newsletters/:id/report]", e);
    return serverError(publicErrorMessage(e, "Couldn't load the report"));
  }
}
