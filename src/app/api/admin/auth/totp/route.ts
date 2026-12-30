/**
 * Two-step sign-in for the signed-in staff member.
 * GET                                  Whether it's on, and whether it can start (PII_KEY set, table there).
 * POST   { action: "start" }           A new secret: key, otpauth link and QR picture. Not on until confirmed.
 * POST   { action: "confirm", code }   Turns it on with the first code from the app.
 * DELETE { code }                      Turns it off; needs a current code.
 * DELETE { userId }                    A super admin turns it off for someone who lost their phone.
 */
import { NextRequest } from "next/server";
import QRCode from "qrcode";
import { requireAdmin } from "@/lib/admin/guard";
import { err, ok, serverError } from "@/lib/api";
import { activeTotp, newSecret, openSecret, otpauthUri, sealSecret, spendCode, totpCanStart } from "@/lib/admin/totp";

export const dynamic = "force-dynamic";

const NOT_READY = "Two-step sign-in needs docs/db/2026-12-30-add-staff-totp.sql run in Supabase first.";
const isMissing = (e: unknown) => (e as { code?: string })?.code === "P2021";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const row = await guard.prisma.staffTotp.findUnique({ where: { userId: guard.admin.id } });
    return ok({ ready: true, enabled: !!row?.enabledAt, enabledAt: row?.enabledAt ?? null, canStart: totpCanStart() });
  } catch (e) {
    if (isMissing(e)) return ok({ ready: false, enabled: false, enabledAt: null, canStart: false });
    console.error("[admin/auth/totp GET]", e);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const body = (await req.json().catch(() => null)) as { action?: unknown; code?: unknown } | null;
  try {
    const userId = guard.admin.id;
    if (body?.action === "start") {
      if (!totpCanStart()) return err("Add PII_KEY in Vercel first: the key is kept encrypted with it.", 503, "PII_KEY_MISSING");
      if (await activeTotp(guard.prisma, userId)) return err("Two-step sign-in is already on. Turn it off first to move it to a new phone.", 409, "ALREADY_ON");
      const user = await guard.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      const secret = newSecret();
      await guard.prisma.staffTotp.upsert({
        where: { userId },
        create: { userId, secret: sealSecret(secret) },
        update: { secret: sealSecret(secret), enabledAt: null, lastStep: null },
      });
      const uri = otpauthUri(secret, user?.email ?? "staff");
      const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220, errorCorrectionLevel: "M" });
      return ok({ secret: secret.replace(/(.{4})/g, "$1 ").trim(), uri, qr });
    }
    if (body?.action === "confirm") {
      const code = typeof body.code === "string" ? body.code : "";
      const row = await guard.prisma.staffTotp.findUnique({ where: { userId } });
      if (!row) return err("Start again: there's no key waiting to be confirmed.", 409, "NOT_STARTED");
      if (row.enabledAt) return ok({ enabled: true });
      if (!(await spendCode(guard.prisma, userId, openSecret(row.secret), code))) return err("That code didn't match. Use the newest code in your app.", 400, "BAD_CODE");
      await guard.prisma.staffTotp.update({ where: { userId }, data: { enabledAt: new Date() } });
      return ok({ enabled: true });
    }
    return err("Unknown action", 400, "INVALID");
  } catch (e) {
    if (isMissing(e)) return err(NOT_READY, 503, "NOT_READY");
    console.error("[admin/auth/totp POST]", e);
    return serverError();
  }
}

export async function DELETE(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { code?: unknown; userId?: unknown } | null;
  const forSomeoneElse = typeof body?.userId === "string" && body.userId.length > 0;
  const guard = await requireAdmin(req, forSomeoneElse ? { superAdminOnly: true, logAs: `Turned off two-step sign-in for ${body!.userId}` } : {});
  if (!guard.ok) return guard.response;
  try {
    if (forSomeoneElse) {
      await guard.prisma.staffTotp.deleteMany({ where: { userId: body!.userId as string } });
      return ok({ enabled: false });
    }
    const row = await activeTotp(guard.prisma, guard.admin.id);
    if (!row) {
      await guard.prisma.staffTotp.deleteMany({ where: { userId: guard.admin.id } });
      return ok({ enabled: false });
    }
    const code = typeof body?.code === "string" ? body.code : "";
    if (!(await spendCode(guard.prisma, guard.admin.id, openSecret(row.secret), code))) return err("Enter a current code from your app to turn this off.", 400, "BAD_CODE");
    await guard.prisma.staffTotp.delete({ where: { userId: guard.admin.id } });
    return ok({ enabled: false });
  } catch (e) {
    if (isMissing(e)) return err(NOT_READY, 503, "NOT_READY");
    console.error("[admin/auth/totp DELETE]", e);
    return serverError();
  }
}
