/**
 * POST /api/admin/departures/:id/host-link   { replace?: true }
 * The private link for this departure's host: travellers, ages, rooms and
 * emergency contacts on their phone, no sign-in. It opens until three days after
 * the trip. { replace: true } makes every earlier link stop working first.
 * Every link handed out is written to the staff log.
 */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { departureMeta } from "@/lib/admin/departures";
import { isMissingTable } from "@/lib/admin/suppliers";
import { hostPath, signHostToken } from "@/lib/host-link";
import { liveSiteUrl } from "@/lib/reviews/link";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const meta = departureMeta(id);
  if (!meta) return notFound("Departure not found");
  const body = (await req.json().catch(() => ({}))) as { replace?: unknown };
  const replace = body?.replace === true;
  const guard = await requireAdmin(req, { logAs: `${replace ? "Replaced" : "Copied"} the host link for ${id}` });
  if (!guard.ok) return guard.response;
  try {
    const host = await guard.prisma.departureHost.findUnique({ where: { departureId: id } });
    if (!host) return err("Add the host first, then copy their link.", 409, "NO_HOST");
    if (!host.hostPhone) return err("Add the host's phone first, so the link goes to the right person.", 409, "NO_HOST_PHONE");
    const link = replace
      ? await guard.prisma.hostLink.upsert({ where: { departureId: id }, create: { departureId: id, version: 2 }, update: { version: { increment: 1 } } })
      : await guard.prisma.hostLink.upsert({ where: { departureId: id }, create: { departureId: id }, update: {} });
    const token = signHostToken(id, link.version, meta.dep.end);
    return ok({ url: `${liveSiteUrl()}${hostPath(token)}`, closesOn: meta.dep.end, replaced: replace });
  } catch (e) {
    if (isMissingTable(e)) return err("Host links need docs/db/2026-12-30-add-host-links.sql run in Supabase first.", 503, "NOT_READY");
    console.error("[admin/departures/host-link]", e);
    return serverError();
  }
}
