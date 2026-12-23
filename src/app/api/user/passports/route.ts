/**
 * GET /api/user/passports   Each saved traveller with their saved passport, if any.
 * The number never leaves the server here: only its last four characters.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, ok, serverError, unauthorized } from "@/lib/api";
import { indiaDay } from "@/lib/attribution";
import { piiReady } from "@/lib/pii";
import { tableMissing, viewPassport } from "@/lib/passports/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) return unauthorized();
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  if (!piiReady()) return err("Saved passports aren't switched on yet.", 503, "NOT_READY");
  try {
    const travellers = await prisma.savedTraveller.findMany({
      where: { userId: auth.sub },
      orderBy: [{ isLead: "desc" }, { createdAt: "asc" }],
      select: { id: true, fullName: true, relationship: true, isLead: true, passport: true },
    });
    const today = indiaDay();
    const res = ok({
      travellers: travellers.map((t) => {
        let passport = null;
        let unreadable = false;
        if (t.passport) {
          try {
            passport = viewPassport(t.passport, today);
          } catch {
            unreadable = true; // sealed with a key this server no longer has
          }
        }
        return { id: t.id, fullName: t.fullName, relationship: t.relationship, isLead: t.isLead, passport, unreadable };
      }),
    });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (e) {
    if (tableMissing(e)) return err("Saved passports aren't switched on yet.", 503, "NOT_READY");
    // Only the kind of error: a message could quote personal details.
    console.error("[user/passports:GET]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
