/**
 * GET    /api/admin/newsletters/[id]   The newsletter with its readiness issues.
 * PATCH  /api/admin/newsletters/[id]   Save edits. Send the `version` you loaded:
 *                                      a stale version gets 409, never a silent overwrite.
 * DELETE /api/admin/newsletters/[id]   Delete a draft or archived newsletter that never went out.
 *                                      Sent newsletters are archived, so their reports stay.
 */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { isEditable, toDetail } from "@/lib/newsletter/admin";
import { LIMITS, parseBlocks } from "@/lib/newsletter/blocks";
import { isAudienceKey } from "@/lib/newsletter/audience";
import { sendMode } from "@/lib/newsletter/provider";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { id } = await params;
    const n = await guard.prisma.newsletter.findUnique({ where: { id } });
    if (!n) return notFound("Newsletter not found");
    return ok({ newsletter: toDetail(n), mode: sendMode() });
  } catch (e) {
    console.error("[admin/newsletters/:id GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load the newsletter"));
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return err("Send a JSON body", 400);
  if (typeof body.version !== "number" || !Number.isInteger(body.version)) return err("version is required", 400);

  const data: Prisma.NewsletterUpdateManyMutationInput = {};
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim()) return err("Give the newsletter a name", 400);
    data.name = body.name.trim().slice(0, LIMITS.name);
  }
  if (body.subject !== undefined) {
    if (typeof body.subject !== "string") return err("subject must be text", 400);
    data.subject = body.subject.slice(0, LIMITS.subject);
  }
  if (body.preheader !== undefined) {
    if (typeof body.preheader !== "string") return err("preheader must be text", 400);
    data.preheader = body.preheader.slice(0, LIMITS.preheader);
  }
  if (body.audience !== undefined) {
    if (!isAudienceKey(body.audience)) return err("Unknown audience", 400);
    data.audience = body.audience;
  }
  if (body.blocks !== undefined) {
    const { blocks, problems } = parseBlocks(body.blocks);
    if (problems.length) {
      return err(problems.map((p) => (p.index >= 0 ? `Block ${p.index + 1}: ${p.message}` : p.message)).join("; "), 422, "INVALID_BLOCKS");
    }
    data.blocks = blocks as unknown as Prisma.InputJsonValue;
  }

  return withIdempotency(
    { prisma, scope: `admin.newsletter.save:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body },
    async () => {
      try {
        const current = await prisma.newsletter.findUnique({ where: { id }, select: { status: true, version: true } });
        if (!current) return notFound("Newsletter not found");
        if (!isEditable(current.status)) {
          return err(`This newsletter is ${current.status.toLowerCase()} and can't be edited`, 409, "NOT_EDITABLE");
        }
        const res = await prisma.newsletter.updateMany({
          where: { id, version: body.version as number, status: { in: ["DRAFT", "SCHEDULED"] } },
          data: { ...data, version: { increment: 1 }, updatedById: admin.id },
        });
        if (res.count === 0) {
          return err("Someone else changed this newsletter. Reload to see their version.", 409, "VERSION_CONFLICT");
        }
        const n = await prisma.newsletter.findUniqueOrThrow({ where: { id } });
        return ok({ newsletter: toDetail(n) });
      } catch (e) {
        console.error("[admin/newsletters/:id PATCH]", e);
        return serverError(publicErrorMessage(e, "Couldn't save"));
      }
    }
  );
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const { id } = await params;
    const n = await prisma.newsletter.findUnique({ where: { id }, select: { status: true } });
    if (!n) return notFound("Newsletter not found");
    const campaignSends = await prisma.newsletterSend.count({ where: { newsletterId: id, kind: "CAMPAIGN" } });
    if (campaignSends > 0 || !["DRAFT", "ARCHIVED"].includes(n.status)) {
      return err("This newsletter went out, so it's kept for its report. Archive it instead.", 409, "HAS_SENDS");
    }
    await prisma.newsletter.deleteMany({ where: { id, status: { in: ["DRAFT", "ARCHIVED"] } } });
    return ok({ deleted: true });
  } catch (e) {
    console.error("[admin/newsletters/:id DELETE]", e);
    return serverError(publicErrorMessage(e, "Couldn't delete"));
  }
}
