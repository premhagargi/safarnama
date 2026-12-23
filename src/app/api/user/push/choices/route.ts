/**
 * GET   /api/user/push/choices   One switch a kind.
 * PATCH /api/user/push/choices   { bookings?: boolean, …, looked?: boolean, agreed?: string }
 *
 * `looked` is marketing. It only goes on with `agreed`: the words the guest
 * said yes to, which must be the ones we have now. Switching it off forgets
 * every trip we remembered for them.
 */
import { NextRequest } from "next/server";
import { badRequest, err, ok, serverError, unauthorized } from "@/lib/api";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { DEFAULTS, isKind, LOOKED_CONSENT, type Kind } from "@/lib/push/rules";
import { choicesOf, noTable } from "@/lib/push/send";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) return unauthorized();
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    return ok({ choices: await choicesOf(prisma, auth.sub) });
  } catch (e) {
    if (noTable(e)) return ok({ choices: DEFAULTS });
    console.error("[user/push/choices:GET]", e);
    return serverError();
  }
}

export async function PATCH(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) return unauthorized();
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  try {
    const { agreed, ...body } = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const wanted = Object.entries(body);
    if (wanted.length === 0 || wanted.some(([k, v]) => !isKind(k) || typeof v !== "boolean")) return badRequest("Send each kind as true or false.");
    const change = Object.fromEntries(wanted) as Partial<Record<Kind, boolean>>;
    if (change.looked && agreed !== LOOKED_CONSENT) return err("This needs your yes to the words shown first.", 409, "CONSENT_CHANGED");
    const consent = change.looked === undefined ? {} : change.looked ? { lookedAt: new Date(), lookedWords: LOOKED_CONSENT } : { lookedAt: null, lookedWords: null };
    await prisma.$transaction([
      prisma.pushChoices.upsert({ where: { userId: auth.sub }, create: { userId: auth.sub, ...change, ...consent }, update: { ...change, ...consent } }),
      ...(change.looked === false ? [prisma.lookedTrip.deleteMany({ where: { userId: auth.sub } })] : []),
    ]);
    return ok({ choices: await choicesOf(prisma, auth.sub) });
  } catch (e) {
    if (noTable(e)) return err("Notifications aren’t switched on yet. Try again later.", 503, "NOT_SET_UP");
    console.error("[user/push/choices:PATCH]", e);
    return serverError();
  }
}
