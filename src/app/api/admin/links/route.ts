/**
 * GET  /api/admin/links   Campaign links (paginated; q, state=active|archived) with clicks and visits.
 * POST /api/admin/links   Make one: { name, path, source, medium, campaign, content? }. Idempotency-Key required.
 */
import { NextRequest } from "next/server";
import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { ok, err, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { cleanDestination, cleanTag, LINK_MEDIUMS, LINK_SOURCES } from "@/lib/campaign-sources";

export const dynamic = "force-dynamic";

// No 0/o, 1/l/i: people read these off posters.
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const newCode = () => Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const q = sp.get("q")?.trim().slice(0, 100);
    const where: Prisma.CampaignLinkWhereInput = {
      archivedAt: sp.get("state") === "archived" ? { not: null } : null,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { campaign: { contains: q, mode: "insensitive" } },
              { code: { contains: q.toLowerCase() } },
              { path: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.campaignLink.count({ where }),
      prisma.campaignLink.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip, take: limit }),
    ]);
    const [clicks, visits] = await Promise.all([
      prisma.linkClickDay.groupBy({ by: ["linkId"], where: { linkId: { in: rows.map((r) => r.id) } }, _sum: { clicks: true } }),
      prisma.visit.groupBy({ by: ["linkCode"], where: { linkCode: { in: rows.map((r) => r.code) } }, _count: { _all: true } }),
    ]);
    const clicksBy = new Map(clicks.map((c) => [c.linkId, c._sum.clicks ?? 0]));
    const visitsBy = new Map(visits.map((v) => [v.linkCode, v._count._all]));
    return ok({
      links: rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        path: r.path,
        source: r.source,
        medium: r.medium,
        campaign: r.campaign,
        content: r.content,
        archived: r.archivedAt !== null,
        createdAt: r.createdAt.toISOString(),
        clicks: clicksBy.get(r.id) ?? 0,
        visits: visitsBy.get(r.code) ?? 0,
      })),
      ...pageMeta(total, page, limit),
    });
  } catch (e) {
    console.error("[admin/links GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load campaign links"));
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return err("Send a JSON body", 400);

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const path = cleanDestination(body.path);
  const source = LINK_SOURCES.find((s) => s.value === body.source)?.value;
  const medium = LINK_MEDIUMS.find((m) => m.value === body.medium)?.value;
  const campaign = cleanTag(body.campaign);
  if (!name) return err("Give the link a name", 400);
  if (!path) return err("Choose a page on this site, starting with /", 400, "BAD_DESTINATION");
  if (!source || !medium) return err("Choose where the link will be used", 400);
  if (!campaign) return err("Give the campaign a name", 400);

  return withIdempotency(
    { prisma, scope: "admin.links.create", key: readIdempotencyKey(req.headers), userId: admin.id, body, required: true },
    async () => {
      try {
        for (let attempt = 0; ; attempt++) {
          try {
            const link = await prisma.campaignLink.create({
              data: { code: newCode(), name, path, source, medium, campaign, content: cleanTag(body.content), createdById: admin.id },
            });
            return ok({ id: link.id, code: link.code }, 201);
          } catch (e) {
            // A code already in use: pick another.
            if ((e as { code?: string }).code !== "P2002" || attempt >= 4) throw e;
          }
        }
      } catch (e) {
        console.error("[admin/links POST]", e);
        return serverError(publicErrorMessage(e, "Couldn't make the link"));
      }
    }
  );
}
