/**
 * Sample bookings for previewing the trips list and invoices on one account.
 *
 * GET    → { count, email }   how many sample bookings exist, and on which account
 * POST   { email, name? }     adds the five sample bookings (safe to repeat)
 * DELETE                      removes every sample booking, payment, refund and invoice
 *
 * Super admins only. POST and DELETE need an Idempotency-Key.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, err, serverError } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { addSampleBookings, countSampleBookings, removeSampleBookings } from "@/lib/sample-bookings";

export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req, { superAdminOnly: true });
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    return ok(await countSampleBookings(prisma));
  } catch (e) {
    console.error("[sample-bookings] count failed", e);
    return serverError("Couldn't count the sample bookings");
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req, { superAdminOnly: true });
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");

  const body = (await req.json().catch(() => null)) as { email?: unknown; name?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!EMAIL.test(email) || email.length > 200) return err("Enter the email address of the account", 422, "INVALID_EMAIL");

  // Only one account holds the samples at a time, so removing them is one click.
  const existing = await countSampleBookings(prisma).catch(() => ({ count: 0, email: null }));
  if (existing.count > 0 && existing.email && existing.email.toLowerCase() !== email) {
    return err(`Sample bookings are already on ${existing.email}. Remove them first.`, 409, "SAMPLES_ON_OTHER_ACCOUNT");
  }

  return withIdempotency(
    { prisma, scope: "admin.sample-bookings.add", key: readIdempotencyKey(req.headers), userId: guard.admin.id, body: { email, name }, required: true },
    async () => {
      try {
        const lines = await addSampleBookings(prisma, email, name || null);
        return ok({ lines, ...(await countSampleBookings(prisma)) }, 201);
      } catch (e) {
        console.error("[sample-bookings] add failed", e);
        return serverError("Couldn't add the sample bookings");
      }
    },
  );
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin(req, { superAdminOnly: true });
  if (!guard.ok) return guard.response;
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");

  return withIdempotency(
    { prisma, scope: "admin.sample-bookings.remove", key: readIdempotencyKey(req.headers), userId: guard.admin.id, body: {}, required: true },
    async () => {
      try {
        return ok(await removeSampleBookings(prisma));
      } catch (e) {
        console.error("[sample-bookings] remove failed", e);
        return serverError("Couldn't remove the sample bookings");
      }
    },
  );
}
