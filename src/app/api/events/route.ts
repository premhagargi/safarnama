/**
 * POST /api/events   { step: "view" | "checkout", trip: "<trip slug>" }
 * Adds one to today's count for that trip and step. No cookie, no id, nothing
 * stored about who sent it. Bots and bursts from one network are ignored.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { COUNTED_STEPS, countStep, isTrip, type CountedStep } from "@/lib/funnel";

export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse/i;
const none = () => new Response(null, { status: 204 });

export async function POST(req: NextRequest) {
  // sendBeacon posts text/plain; fetch posts JSON. Either reads the same.
  const body = (await req.text().then((t) => JSON.parse(t)).catch(() => null)) as { step?: unknown; trip?: unknown } | null;
  const step = body?.step;
  const trip = typeof body?.trip === "string" ? body.trip : "";
  if (!COUNTED_STEPS.includes(step as CountedStep) || !isTrip(trip)) return new Response(null, { status: 400 });
  if (BOT.test(req.headers.get("user-agent") ?? "")) return none();
  if (!checkRateLimit(`events:${getClientIp(req)}`, 120, 10 * 60 * 1000).allowed) return none();
  const prisma = getPrisma();
  if (prisma) await countStep(prisma, trip, step as CountedStep);
  return none();
}
