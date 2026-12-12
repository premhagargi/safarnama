/**
 * POST /api/itineraries/:reference/respond   The guest accepts, asks for changes or declines.
 * Body: { t, action: "accept" | "changes" | "decline", note? }. Idempotency-Key required.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { ITINERARY_LIMITS } from "@/lib/itinerary/days";
import { findShared, readGuestToken } from "@/lib/itinerary/public";
import { toPublic } from "@/lib/itinerary/server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ reference: string }> };
const NEXT = { accept: "ACCEPTED", changes: "CHANGES_REQUESTED", decline: "DECLINED" } as const;

export async function POST(req: NextRequest, { params }: Ctx) {
  const limit = checkRateLimit(`itinerary-respond:${getClientIp(req)}`, 10, 10 * 60_000);
  if (!limit.allowed) return err("Too many tries. Wait a few minutes and try again.", 429, "RATE_LIMITED");
  const prisma = getPrisma();
  if (!prisma) return serverError("Database connection unavailable");
  const { reference } = await params;
  const body = (await req.json().catch(() => null)) as { t?: unknown; action?: unknown; note?: unknown } | null;
  const action = typeof body?.action === "string" && body.action in NEXT ? (body.action as keyof typeof NEXT) : null;
  if (!action) return err("Choose accept, ask for changes or decline", 400);
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, ITINERARY_LIMITS.response) : "";
  if (action === "changes" && note.length < 3) return err("Tell us what you'd like changed", 422, "NOTE_REQUIRED");

  return withIdempotency(
    { prisma, scope: `itinerary.respond:${reference}`, key: readIdempotencyKey(req.headers), body: { action, note }, required: true },
    async () => {
      try {
        const row = await findShared(prisma, decodeURIComponent(reference), readGuestToken(req, body));
        if (!row) return err("This link doesn't open an itinerary. Ask the team for a fresh one.", 404, "NOT_FOUND");
        const target = NEXT[action];
        if (row.status === target && action !== "changes") return ok({ itinerary: toPublic(row) });
        if (row.status === "ACCEPTED") return err("You've already accepted this itinerary. Write to us if anything needs to change.", 409, "ALREADY_ACCEPTED");
        if (row.status === "DECLINED") return err("You've declined this itinerary. Write to us if you'd like to pick it up again.", 409, "ALREADY_DECLINED");
        if (action === "accept" && toPublic(row).expired) {
          return err("This itinerary's price has lapsed. Ask the team to refresh it.", 409, "EXPIRED");
        }
        const moved = await prisma.itinerary.updateMany({
          where: { id: row.id, status: row.status },
          data: { status: target, respondedAt: new Date(), response: note || null, version: { increment: 1 } },
        });
        if (moved.count === 0) return err("This itinerary was just updated. Reload the page to see the latest.", 409, "CHANGED");
        const fresh = await prisma.itinerary.findUniqueOrThrow({ where: { id: row.id } });
        return ok({ itinerary: toPublic(fresh) });
      } catch (e) {
        console.error("[itineraries/:reference/respond]", e);
        return serverError("Couldn't send your answer. Try again in a moment.");
      }
    }
  );
}
