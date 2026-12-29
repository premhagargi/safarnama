/**
 * POST /api/inquiries
 *
 * The single public intake for every form that is not a booking:
 *   kind "LEAD"     — save details to unlock a trip, or "get first word"
 *   kind "TRIP"     — a question about one trip
 *   kind "PARTNER"  — a hotel / spa / restaurant / transport / activity applying
 *   kind "SCOUT"    — a college student applying to be a Scout
 *
 * Public, so it is defended accordingly: a honeypot field, per-IP rate
 * limiting, strict length caps, and a closed set of accepted payload keys
 * per kind (nothing else is stored).
 *
 * Body: { kind, name, phone?, email?, subject?, referralCode?, payload?, company_website? }
 */
import { NextRequest } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { recordConversion } from "@/lib/attribution";

export const dynamic = "force-dynamic";

type Kind = "LEAD" | "TRIP" | "PARTNER" | "SCOUT";

/** Payload keys accepted per kind. Everything else is dropped. */
const ALLOWED: Record<Kind, string[]> = {
  LEAD: ["message", "notes", "city", "tripSlug", "whatsapp", "source", "destinationWishlist", "travelStyle", "rsvpReference"],
  TRIP: ["tripSlug", "travellers", "departureId", "city", "message"],
  PARTNER: ["category", "businessName", "contactRole", "city", "website", "instagram", "message", "capacity"],
  SCOUT: ["college", "year", "city", "instagram", "why"],
};

/** Kept for every kind: which privacy policy the person agreed to when they ticked the box. */
const ALWAYS = ["consent"];

/** What people write in their own words gets more room than a one-line answer. */
const LONG = new Set(["message", "notes", "why"]);

/** Which fields each kind must supply. */
const REQUIRED: Record<Kind, { phone: boolean; email: boolean; payload: string[] }> = {
  LEAD: { phone: true, email: false, payload: [] },
  TRIP: { phone: true, email: false, payload: ["tripSlug"] },
  PARTNER: { phone: true, email: true, payload: ["category", "businessName", "city"] },
  SCOUT: { phone: true, email: true, payload: ["college", "year", "city"] },
};

// In-memory limiter: fine for one instance, and a speed bump rather than a wall.
const hits = new Map<string, { n: number; reset: number }>();
const LIMIT = 8;
const WINDOW_MS = 10 * 60 * 1000;

function limited(key: string): boolean {
  const now = Date.now();
  const e = hits.get(key);
  if (!e || now > e.reset) {
    hits.set(key, { n: 1, reset: now + WINDOW_MS });
    return false;
  }
  e.n += 1;
  return e.n > LIMIT;
}

const clip = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return err("Invalid request body");

    // Honeypot: real users never fill this. Pretend success so bots learn nothing.
    if (clip(body.company_website, 200)) return ok({ id: "ok" }, 201);

    const kind = body.kind as Kind;
    if (!ALLOWED[kind]) return err("kind must be LEAD, TRIP, PARTNER or SCOUT");

    const fwd = req.headers.get("x-forwarded-for");
    const ip = fwd ? fwd.split(",")[0].trim() : "127.0.0.1";
    const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
    if (limited(ipHash)) return err("Too many submissions. Please try again in a few minutes.", 429, "RATE_LIMITED");

    const name = clip(body.name, 120);
    if (name.length < 2) return err("Please tell us your name");

    const need = REQUIRED[kind];

    // ── Phone ──────────────────────────────────────────────
    let normalizedPhone: string | null = null;
    const rawPhone = clip(body.phone, 32);
    if (rawPhone) {
      const p = normalizePhoneNumber(rawPhone);
      if (!p.isValid) return err("Please enter a valid phone number with its country code");
      normalizedPhone = p.normalized;
    } else if (need.phone) {
      return err("A phone number is required");
    }

    // ── Email ──────────────────────────────────────────────
    const email = clip(body.email, 160).toLowerCase();
    if (email && !EMAIL.test(email)) return err("That email address doesn't look right");
    if (need.email && !email) return err("An email address is required");

    // ── Payload: whitelist, clip, require ──────────────────
    const incoming = (body.payload && typeof body.payload === "object" ? body.payload : {}) as Record<string, unknown>;
    const payload: Record<string, string | number | boolean> = {};
    for (const key of [...ALLOWED[kind], ...ALWAYS]) {
      const v = incoming[key];
      if (typeof v === "string") {
        const c = clip(v, LONG.has(key) ? 1200 : 200);
        if (c) payload[key] = c;
      } else if (typeof v === "number" && Number.isFinite(v)) {
        payload[key] = v;
      } else if (typeof v === "boolean") {
        payload[key] = v;
      }
    }
    for (const key of need.payload) {
      if (payload[key] === undefined || payload[key] === "") return err(`${key} is required`);
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // A double click or a retry with the same key lands as one enquiry and
    // counts one scout conversion.
    return await withIdempotency(
      { prisma, scope: "inquiry.create", key: readIdempotencyKey(req.headers), body },
      async () => {
        // ── Scout attribution (only if the code is real) ───────
        let referralCode: string | null = null;
        let scoutId: string | null = null;
        const rawRef = clip(body.referralCode, 64);
        if (rawRef) {
          const link = await prisma.referralLink.findUnique({
            where: { code: rawRef },
            select: { code: true, scoutId: true },
          });
          if (link) {
            referralCode = link.code;
            scoutId = link.scoutId;
          }
        }

        const subject =
          clip(body.subject, 160) ||
          (kind === "PARTNER" ? String(payload.businessName ?? "") : String(payload.tripSlug ?? "")) ||
          null;

        const row = await prisma.inquiry.create({
          data: {
            kind,
            name,
            email: email || null,
            phone: rawPhone || null,
            normalizedPhone,
            subject,
            payload: payload as object,
            referralCode,
            ipHash,
          },
          select: { id: true, createdAt: true },
        });

        // Which campaign brought them. Never blocks an enquiry.
        await recordConversion(prisma, req, "INQUIRY", row.id);

        // A saved lead credited to a Scout counts as a conversion (plan §5A).
        if (scoutId && kind === "LEAD") {
          prisma.scout
            .update({ where: { id: scoutId }, data: { totalConverted: { increment: 1 } } })
            .catch((e: unknown) => console.warn("[inquiries] scout counter failed:", e));
        }

        return ok({ id: row.id, receivedAt: row.createdAt.toISOString() }, 201);
      }
    );
  } catch (e) {
    console.error("[inquiries POST]", e);
    return serverError();
  }
}
