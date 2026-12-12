/**
 * POST /api/admin/newsletters/[id]/test   { to?: string[] }   Send a test copy.
 * Defaults to the signed-in admin. Up to 5 addresses. Idempotency-Key required.
 * Test copies use a dummy unsubscribe link, so nobody is unsubscribed by a test.
 */
import crypto from "crypto";
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { isEmail } from "@/lib/newsletter/admin";
import { checkReadiness, emailFor } from "@/lib/newsletter/dispatch";
import { sendBatch, sendMode } from "@/lib/newsletter/provider";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  const body = ((await req.json().catch(() => null)) ?? {}) as { to?: unknown };
  const raw = body.to === undefined ? [admin.email] : body.to;
  if (!Array.isArray(raw) || raw.length === 0) return err("Add at least one address", 400);
  if (raw.length > 5) return err("Send a test to five addresses at most", 400);
  const bad = raw.find((a) => !isEmail(a));
  if (bad !== undefined) return err(`${String(bad).slice(0, 80)} isn't an email address`, 400);
  const to = [...new Set((raw as string[]).map((a) => a.trim().toLowerCase()))];

  const key = readIdempotencyKey(req.headers);
  return withIdempotency(
    { prisma, scope: `admin.newsletter.test:${id}`, key, userId: admin.id, body: { to }, required: true },
    async () => {
      try {
        const n = await prisma.newsletter.findUnique({ where: { id } });
        if (!n) return notFound("Newsletter not found");
        if (!n.subject.trim()) return err("Add a subject line before sending a test", 422, "NOT_READY");

        const rows = await prisma.$transaction(
          to.map((email) =>
            prisma.newsletterSend.create({
              data: { newsletterId: id, email, kind: "TEST", dedupeKey: `t:${id}:${crypto.randomUUID()}`, status: "SENDING", attempts: 1 },
              select: { id: true, email: true },
            })
          )
        );
        const emails = rows.map((r) =>
          emailFor(n, { sendId: r.id, email: r.email, name: r.email === admin.email ? admin.name : null, unsubscribeToken: null }, { test: true })
        );
        const outcomes = await sendBatch(emails, `nltest_${rows.map((r) => r.id).join("_")}`);
        const now = new Date();
        await prisma.$transaction(
          outcomes.map((o) =>
            prisma.newsletterSend.update({
              where: { id: o.sendId },
              data: o.ok ? { status: "SENT", providerId: o.providerId, sentAt: now } : { status: "FAILED", error: o.error },
            })
          )
        );
        const results = outcomes.map((o, i) => ({
          email: rows[i].email,
          ok: o.ok,
          deliveredTo: o.ok ? o.deliveredTo : null,
          error: o.ok ? null : o.error,
        }));
        if (results.every((r) => !r.ok)) return err(`The test didn't send: ${results[0].error}`, 502, "PROVIDER_ERROR");
        return ok({ mode: sendMode(), results, warnings: checkReadiness(n).issues });
      } catch (e) {
        console.error("[admin/newsletters/:id/test]", e);
        return serverError(publicErrorMessage(e, "Couldn't send the test"));
      }
    }
  );
}
