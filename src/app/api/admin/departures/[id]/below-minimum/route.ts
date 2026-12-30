/**
 * GET  /api/admin/departures/:id/below-minimum   Each city of the date: minimum, bookings, travellers.
 * POST { action: "move", from, to }              Moves every booking from one city to another (our cost).
 * POST { action: "cancel", city }                Ends every booking from the city; paid ones refunded in full.
 * The policy behind both is on /policies/cancellation/. Money moves, so super admins only once one exists,
 * and both are written to the staff log.
 */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { departureMeta } from "@/lib/admin/departures";
import { ActionRefused, cancelCity, citiesOf, moveCity } from "@/lib/admin/below-minimum";
import { LedgerConflictError } from "@/lib/seat-ledger";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const id = decodeURIComponent((await params).id);
  if (!departureMeta(id)) return notFound("Departure not found");
  try {
    return ok({ cities: await citiesOf(guard.prisma, id) });
  } catch (e) {
    console.error("[admin/departures/below-minimum GET]", e);
    return serverError();
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const id = decodeURIComponent((await params).id);
  const meta = departureMeta(id);
  if (!meta) return notFound("Departure not found");
  const body = (await req.json().catch(() => null)) as { action?: unknown; from?: unknown; to?: unknown; city?: unknown } | null;
  const cities = meta.dep.origins.map((o) => o.city as string);
  const isCity = (v: unknown): v is string => typeof v === "string" && cities.includes(v);
  const what =
    body?.action === "move" && isCity(body.from) && isCity(body.to)
      ? `Moved ${id} bookings from ${body.from} to ${body.to}`
      : body?.action === "cancel" && isCity(body.city)
        ? `Cancelled and refunded ${id} from ${body.city}`
        : null;
  if (!what) return err("Say which city, and where to move it or that it's cancelled.", 400, "INVALID");
  const guard = await requireAdmin(req, { sensitive: true, logAs: what });
  if (!guard.ok) return guard.response;
  if (meta.dep.start <= new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })) return err("This date has already left.", 409, "DEPARTED");
  try {
    if (body!.action === "move") return ok({ ...(await moveCity(guard.prisma, id, body!.from as string, body!.to as string)), cities: await citiesOf(guard.prisma, id) });
    return ok({ ...(await cancelCity(guard.prisma, guard.admin.id, id, body!.city as string)), cities: await citiesOf(guard.prisma, id) });
  } catch (e) {
    if (e instanceof ActionRefused) return err(e.message, e.status, "REFUSED");
    if (e instanceof LedgerConflictError) return err(e.message, 409, "CONFLICT");
    console.error("[admin/departures/below-minimum POST]", e);
    return serverError();
  }
}
