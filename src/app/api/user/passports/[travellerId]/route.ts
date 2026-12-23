/**
 * PUT    Save or replace one traveller's passport. An empty number keeps the saved one.
 * DELETE Delete it. Nothing is kept: no copy, no stub.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, notFound, ok, serverError, unauthorized } from "@/lib/api";
import { indiaDay } from "@/lib/attribution";
import { piiReady } from "@/lib/pii";
import { checkRateLimit } from "@/lib/rate-limit";
import { checkPassport } from "@/lib/passports/rules";
import { savePassport, tableMissing, viewPassport } from "@/lib/passports/service";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ travellerId: string }> };

async function ownTraveller(req: NextRequest, ctx: Ctx) {
  const auth = getAuthFromRequest(req);
  if (!auth) return { ok: false as const, response: unauthorized() };
  const prisma = getPrisma();
  if (!prisma) return { ok: false as const, response: serverError("Database not configured") };
  if (!piiReady()) return { ok: false as const, response: err("Saved passports aren't switched on yet.", 503, "NOT_READY") };
  const { travellerId } = await ctx.params;
  const traveller = await prisma.savedTraveller.findFirst({ where: { id: travellerId, userId: auth.sub }, select: { id: true, passport: true } });
  if (!traveller) return { ok: false as const, response: notFound("Traveller") };
  return { ok: true as const, prisma, userId: auth.sub, traveller };
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const found = await ownTraveller(req, ctx);
    if (!found.ok) return found.response;
    if (!checkRateLimit(`passport-save:${found.userId}`, 20, 10 * 60_000).allowed) return err("Too many changes. Wait a few minutes.", 429);
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return err("We couldn't read that. Try again.", 400);
    const today = indiaDay();
    const checked = checkPassport(body, { today, keepNumber: !!found.traveller.passport });
    if (!checked.ok) return err(checked.message, 400, `FIELD_${checked.field}`);
    const saved = await savePassport(found.prisma, found.userId, found.traveller.id, checked.details);
    const res = ok({ passport: viewPassport(saved, today) }, found.traveller.passport ? 200 : 201);
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (e) {
    if (tableMissing(e)) return err("Saved passports aren't switched on yet.", 503, "NOT_READY");
    console.error("[user/passports:PUT]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  try {
    const found = await ownTraveller(req, ctx);
    if (!found.ok) return found.response;
    await found.prisma.savedPassport.deleteMany({ where: { travellerId: found.traveller.id, userId: found.userId } });
    return ok({ deleted: true });
  } catch (e) {
    if (tableMissing(e)) return err("Saved passports aren't switched on yet.", 503, "NOT_READY");
    console.error("[user/passports:DELETE]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
