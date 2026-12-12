/**
 * GET  /api/admin/newsletters   List newsletters (paginated; status, q).
 * POST /api/admin/newsletters   Create a draft from a template. Idempotency-Key required.
 */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ok, err, serverError } from "@/lib/api";
import { requireAdmin, parsePagination, pageMeta, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { campaignStats, NEWSLETTER_STATUSES, statsFor, toListItem } from "@/lib/newsletter/admin";
import { LIMITS } from "@/lib/newsletter/blocks";
import { templateByKey } from "@/lib/newsletter/templates";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, { limit: 25, maxLimit: 100 });
    const status = pickEnum(sp.get("status"), NEWSLETTER_STATUSES);
    const q = sp.get("q")?.trim().slice(0, 100);

    const where: Prisma.NewsletterWhereInput = {
      // "Active" (no status) hides the archive, the way every mail tool does.
      ...(status === "SENT" ? { status: { in: ["SENT", "SENDING"] } } : status ? { status } : { status: { not: "ARCHIVED" } }),
      ...(q
        ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { subject: { contains: q, mode: "insensitive" } }] }
        : {}),
    };

    const [total, rows, grouped] = await Promise.all([
      prisma.newsletter.count({ where }),
      prisma.newsletter.findMany({ where, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], skip, take: limit }),
      prisma.newsletter.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    const stats = await campaignStats(
      prisma,
      rows.filter((r) => r.status === "SENT" || r.status === "SENDING" || r.archivedFrom === "SENT").map((r) => r.id)
    );
    const counts = Object.fromEntries(NEWSLETTER_STATUSES.map((s) => [s, grouped.find((g) => g.status === s)?._count._all ?? 0]));

    return ok({
      newsletters: rows.map((r) => toListItem(r, statsFor(stats, r.id))),
      counts,
      ...pageMeta(total, page, limit),
    });
  } catch (e) {
    console.error("[admin/newsletters GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load newsletters"));
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const body = (await req.json().catch(() => null)) as { template?: unknown; name?: unknown } | null;
  if (!body || typeof body !== "object") return err("Send a JSON body", 400);

  return withIdempotency(
    { prisma, scope: "admin.newsletter.create", key: readIdempotencyKey(req.headers), userId: admin.id, body, required: true },
    async () => {
      try {
        const t = templateByKey(typeof body.template === "string" ? body.template : undefined);
        const name =
          (typeof body.name === "string" && body.name.trim().slice(0, LIMITS.name)) ||
          (t.key === "blank" ? "Untitled newsletter" : t.name);
        const n = await prisma.newsletter.create({
          data: {
            name,
            subject: t.subject,
            preheader: t.preheader,
            blocks: t.blocks() as unknown as Prisma.InputJsonValue,
            createdById: admin.id,
            updatedById: admin.id,
          },
          select: { id: true },
        });
        return ok({ id: n.id }, 201);
      } catch (e) {
        console.error("[admin/newsletters POST]", e);
        return serverError(publicErrorMessage(e, "Couldn't create the newsletter"));
      }
    }
  );
}
