/**
 * GET  /api/admin/departures/:id/plan   The departure's host, its costs and its margin.
 * POST                                   { cost } adds a cost; { host } sets the host.
 * PATCH                                  { costId, paid: true|false } marks a cost paid or not.
 * DELETE ?costId=                        Removes a cost.
 * Margin is money, so it is shown to super admins only once one exists.
 */
import { NextRequest } from "next/server";
import { mayHandleMoney, requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { departureMeta } from "@/lib/admin/departures";
import { departureRevenue, isMissingTable, marginOf, readCost } from "@/lib/admin/suppliers";

export const dynamic = "force-dynamic";
const NOT_READY = "Costs and hosts need docs/db/2026-12-30-add-suppliers.sql run in Supabase first.";

async function idOf(params: Promise<{ id: string }>) {
  const id = decodeURIComponent((await params).id);
  return departureMeta(id) ? id : null;
}


export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const id = await idOf(params);
  if (!id) return notFound("Departure not found");
  try {
    const [host, costs, rev] = await Promise.all([
      guard.prisma.departureHost.findUnique({ where: { departureId: id } }),
      guard.prisma.departureCost.findMany({ where: { departureId: id }, orderBy: { createdAt: "asc" }, include: { supplier: { select: { id: true, name: true } } } }),
      departureRevenue(guard.prisma, id),
    ]);
    const money = await mayHandleMoney(guard.prisma, guard.admin);
    const list = costs.map((c) => ({ ...c, amount: Number(c.amount) }));
    return ok({
      ready: true,
      host,
      costs: money ? list : [],
      margin: money ? marginOf(rev.revenue, rev.travellers, list) : null,
    });
  } catch (e) {
    if (isMissingTable(e)) return ok({ ready: false, host: null, costs: [], margin: null });
    console.error("[admin/departures/plan GET]", e);
    return serverError();
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const id = await idOf(params);
  if (!id) return notFound("Departure not found");
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (body?.host && typeof body.host === "object") {
      const h = body.host as Record<string, unknown>;
      const hostName = typeof h.hostName === "string" ? h.hostName.trim().slice(0, 120) : "";
      if (!hostName) return err("Add the host's name.", 400, "INVALID");
      const data = {
        hostName,
        hostPhone: typeof h.hostPhone === "string" && h.hostPhone.trim() ? h.hostPhone.trim().slice(0, 30) : null,
        briefing: typeof h.briefing === "string" && h.briefing.trim() ? h.briefing.trim().slice(0, 4000) : null,
      };
      const before = await guard.prisma.departureHost.findUnique({ where: { departureId: id } });
      const host = await guard.prisma.departureHost.upsert({ where: { departureId: id }, create: { departureId: id, ...data }, update: data });
      // A different person (or phone) means the old host's link stops opening. A briefing edit keeps it.
      if (before && (before.hostName !== data.hostName || before.hostPhone !== data.hostPhone)) {
        await guard.prisma.hostLink.update({ where: { departureId: id }, data: { version: { increment: 1 } } }).catch(() => null);
      }
      return ok({ host });
    }
    if (!(await mayHandleMoney(guard.prisma, guard.admin))) return err("Only a super admin can add costs.", 403, "FORBIDDEN");
    const read = readCost((body?.cost ?? null) as Record<string, unknown> | null);
    if (!read.ok) return err(read.error, 400, "INVALID");
    const cost = await guard.prisma.departureCost.create({ data: { departureId: id, ...read.value } });
    return ok({ cost: { ...cost, amount: Number(cost.amount) } }, 201);
  } catch (e) {
    if (isMissingTable(e)) return err(NOT_READY, 503, "NOT_READY");
    console.error("[admin/departures/plan POST]", e);
    return serverError();
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req, { sensitive: true });
  if (!guard.ok) return guard.response;
  const id = await idOf(params);
  if (!id) return notFound("Departure not found");
  const body = (await req.json().catch(() => null)) as { costId?: unknown; paid?: unknown } | null;
  if (typeof body?.costId !== "string" || typeof body.paid !== "boolean") return err("Say which cost and whether it's paid.", 400, "INVALID");
  try {
    const res = await guard.prisma.departureCost.updateMany({ where: { id: body.costId, departureId: id }, data: { paidOn: body.paid ? new Date() : null } });
    return res.count ? ok({ updated: true }) : notFound("Cost not found");
  } catch (e) {
    if (isMissingTable(e)) return err(NOT_READY, 503, "NOT_READY");
    console.error("[admin/departures/plan PATCH]", e);
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req, { sensitive: true });
  if (!guard.ok) return guard.response;
  const id = await idOf(params);
  if (!id) return notFound("Departure not found");
  const costId = new URL(req.url).searchParams.get("costId") ?? "";
  try {
    const res = await guard.prisma.departureCost.deleteMany({ where: { id: costId, departureId: id } });
    return res.count ? ok({ deleted: true }) : notFound("Cost not found");
  } catch (e) {
    if (isMissingTable(e)) return err(NOT_READY, 503, "NOT_READY");
    console.error("[admin/departures/plan DELETE]", e);
    return serverError();
  }
}
