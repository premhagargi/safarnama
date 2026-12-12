/**
 * GET    /api/admin/itineraries/:id   One itinerary, with what's missing before it can go out.
 * PATCH  /api/admin/itineraries/:id   Save edits. Needs the version it was loaded at, so two
 *                                     people editing can't overwrite each other.
 * DELETE /api/admin/itineraries/:id   Only for one that was never sent. Sent ones are archived.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { emailConfigured } from "@/lib/email";
import { parseItineraryPatch } from "@/lib/itinerary/patch";
import { toDetail } from "@/lib/itinerary/server";
import { EDITABLE_ITINERARY } from "@/lib/itinerary/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { id } = await params;
  try {
    const row = await guard.prisma.itinerary.findUnique({ where: { id } });
    if (!row) return notFound("Itinerary");
    return ok({ itinerary: toDetail(row), emailConfigured: emailConfigured() });
  } catch (e) {
    console.error("[admin/itineraries/:id GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load the itinerary"));
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return err("Send a JSON body", 400);
  const version = Number(body.version);
  if (!Number.isInteger(version) || version < 1) return err("Send the version you're editing", 400);

  const parsed = parseItineraryPatch(body);
  if ("error" in parsed) return err(parsed.error, 422, parsed.code ?? "INVALID");

  return withIdempotency(
    { prisma, scope: `admin.itinerary.save:${id}`, key: readIdempotencyKey(req.headers), userId: admin.id, body },
    async () => {
      try {
        const res = await prisma.itinerary.updateMany({
          where: { id, version, status: { in: [...EDITABLE_ITINERARY] } },
          data: { ...parsed.data, version: { increment: 1 }, updatedById: admin.id },
        });
        const row = await prisma.itinerary.findUnique({ where: { id } });
        if (!row) return notFound("Itinerary");
        if (res.count === 0) {
          if (!EDITABLE_ITINERARY.includes(row.status)) {
            return err("This itinerary can't be edited now. Duplicate it to make a new version.", 409, "NOT_EDITABLE");
          }
          return err("Someone else saved this itinerary since you opened it.", 409, "VERSION_CONFLICT");
        }
        return ok({ itinerary: toDetail(row) });
      } catch (e) {
        console.error("[admin/itineraries/:id PATCH]", e);
        return serverError(publicErrorMessage(e, "Couldn't save the itinerary"));
      }
    }
  );
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { id } = await params;
  try {
    const row = await guard.prisma.itinerary.findUnique({ where: { id }, select: { sentAt: true } });
    // Deleting twice is fine: the second call finds nothing and says so plainly.
    if (!row) return ok({ deleted: true });
    if (row.sentAt) return err("The guest has this itinerary's link. Archive it instead.", 409, "ALREADY_SENT");
    await guard.prisma.itinerary.deleteMany({ where: { id, sentAt: null } });
    return ok({ deleted: true });
  } catch (e) {
    console.error("[admin/itineraries/:id DELETE]", e);
    return serverError(publicErrorMessage(e, "Couldn't delete the itinerary"));
  }
}
