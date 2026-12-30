/** GET /api/admin/departures   Upcoming departures with seats sold and held across their cities. */
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { listDepartures } from "@/lib/admin/departures";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const past = new URL(req.url).searchParams.get("past") === "1";
    return ok({ departures: await listDepartures(guard.prisma, { includePast: past }) });
  } catch (e) {
    console.error("[admin/departures]", e);
    return serverError();
  }
}
