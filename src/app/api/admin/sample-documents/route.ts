/**
 * Sample passports and visas on one account, for checking those screens.
 *
 * GET    → { count, email }   how many exist, and on which account
 * POST   { email }            adds the five (safe to repeat); the account must exist
 * DELETE                      removes them, with their scans, visas and history
 *
 * Any admin. POST and DELETE need an Idempotency-Key.
 */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { err, ok, serverError } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { piiReady } from "@/lib/pii";
import { addSampleDocuments, countSampleDocuments, removeSampleDocuments } from "@/lib/sample-documents";

export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    return ok({ ...(await countSampleDocuments(guard.prisma)), keyReady: piiReady() });
  } catch (e) {
    console.error("[sample-documents] count failed", e);
    return serverError("Couldn't check for sample passports");
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  if (!piiReady()) return err("PII_KEY isn't set on the server, so passports can't be stored.", 503, "NOT_READY");

  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email) || email.length > 200) return err("Enter the email address of the account", 422, "INVALID_EMAIL");

  const existing = await countSampleDocuments(prisma).catch(() => ({ count: 0, email: null }));
  if (existing.count > 0 && existing.email && existing.email.toLowerCase() !== email) {
    return err(`Sample passports are already on ${existing.email}. Remove them first.`, 409, "SAMPLES_ON_OTHER_ACCOUNT");
  }

  return withIdempotency(
    { prisma, scope: "admin.sample-documents.add", key: readIdempotencyKey(req.headers), userId: admin.id, body: { email }, required: true },
    async () => {
      try {
        const lines = await addSampleDocuments(prisma, email);
        return ok({ lines, ...(await countSampleDocuments(prisma)) }, 201);
      } catch (e) {
        if ((e as { code?: string }).code === "NO_ACCOUNT") return err("No account uses that email. Sign in on the site with it once first.", 404, "NO_ACCOUNT");
        if ((e as { code?: string }).code === "P2021") return err("The visa tables aren't in the database yet (docs/db/2026-12-23-add-visas.sql).", 503, "NO_TABLES");
        console.error("[sample-documents] add failed", e);
        return serverError("Couldn't add the sample passports");
      }
    },
  );
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  return withIdempotency(
    { prisma, scope: "admin.sample-documents.remove", key: readIdempotencyKey(req.headers), userId: admin.id, body: {}, required: true },
    async () => {
      try {
        return ok(await removeSampleDocuments(prisma));
      } catch (e) {
        console.error("[sample-documents] remove failed", e);
        return serverError("Couldn't remove the sample passports");
      }
    },
  );
}
