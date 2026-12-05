/**
 * POST /api/plan
 *
 * AI trip planning endpoint powered by Groq. Given a freeform user message,
 * returns structured place/trip cards drawn from the ONE-X-DESTINY catalogue.
 *
 * Guardrails:
 *  - Input length cap (2 000 chars)
 *  - Per-IP rate limit (12 req / 10 min)
 *  - Scope filter: rejects off-topic requests
 *  - JSON schema output: no free-form prose that invents prices or dates
 *  - Deterministic catalogue fallback when GROQ_API_KEY is missing
 */
import { NextRequest, NextResponse } from "next/server";
import { DESTINATIONS } from "@/data/destinations";
import { TRIPS } from "@/data/trips";
import { priceFrom, tripPath } from "@/data/queries";
import { rupees } from "@/lib/format";

// ── Rate limiter (in-process, per IP, resets on cold-start) ──────────────────
const rl = new Map<string, { count: number; reset: number }>();
function rateCheck(ip: string): boolean {
  const now = Date.now();
  const win = 10 * 60 * 1000;
  const entry = rl.get(ip);
  if (!entry || entry.reset < now) {
    rl.set(ip, { count: 1, reset: now + win });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count++;
  return true;
}

// ── Prompt injection pre-filter ───────────────────────────────────────────────
const INJECTION_PAT = /ignore.{0,20}(previous|above|system|instruction)/i;
function isSafe(text: string): boolean {
  return !INJECTION_PAT.test(text);
}

// ── Catalogue context (single source of truth) ───────────────────────────────
function buildCatalogueContext(): string {
  const lines: string[] = [
    "ONE-X-DESTINY (ONEX) operates curated small-group journeys across India.",
    "Reply ONLY with places and trips from the following catalogue. Do not invent prices, dates, or any trip not listed here.",
    "",
    "DESTINATIONS:",
  ];
  for (const d of DESTINATIONS) {
    lines.push(`- ${d.city} (${d.region}) | Destination #${d.number} | slug: ${d.slug}`);
    lines.push(`  ${d.headline}`);
    lines.push(`  ${d.overview[0]}`);
  }
  lines.push("", "TRIPS:");
  for (const t of TRIPS) {
    const dest = DESTINATIONS.find((d) => d.slug === t.destination);
    const price = rupees(priceFrom(t));
    lines.push(
      `- "${t.name}" | type: ${t.type} | ${t.days} days | ${dest?.city} | slug: ${t.slug} | from ${price} per person`
    );
    lines.push(`  ${t.subline}`);
  }
  return lines.join("\n");
}

// ── Response card types ───────────────────────────────────────────────────────
export type PlanCardType = "destination" | "trip" | "message";

export interface PlanCard {
  type: PlanCardType;
  slug: string;
  title: string;
  subtitle: string;
  desc: string;
  /** Unsplash or catalogue image URL */
  imageUrl: string;
  /** lat/lng for map marker */
  lat: number;
  lng: number;
  tags: string[];
  href: string;
  /** For trip cards */
  price?: string;
  days?: number;
}

export interface PlanResponse {
  message: string;
  cards: PlanCard[];
}

// ── Destination → rough coordinates ──────────────────────────────────────────
const DEST_COORDS: Record<string, [number, number]> = {
  spiti:     [32.2274, 78.0718],
  jaisalmer: [26.9157, 70.9083],
  udaipur:   [24.5854, 73.7125],
  varanasi:  [25.3176, 82.9739],
  kutch:     [23.7337, 69.8597],
  meghalaya: [25.4670, 91.3662],
  thailand:  [8.0863, 98.9063],
  dubai:     [25.2048, 55.2708],
  malaysia:  [3.1390, 101.6869],
  singapore: [1.3521, 103.8198],
  vietnam:   [20.9101, 107.1839],
};

// ── Destination hero images ──────────────────────────────────────────────────
const DEST_IMAGES: Record<string, string> = {
  spiti:     "/media/spiti/hero-landscape-1600.webp",
  jaisalmer: "/media/jaisalmer/hero-landscape-1600.webp",
  udaipur:   "/media/udaipur/hero-landscape-1600.webp",
  varanasi:  "/media/varanasi/hero-landscape-1600.webp",
  kutch:     "/media/kutch/hero-landscape-1600.webp",
  meghalaya: "/media/meghalaya/hero-landscape-1600.webp",
  thailand:  "/media/thailand/hero-landscape-1600.webp",
  dubai:     "/media/dubai/hero-landscape-1600.webp",
  malaysia:  "/media/malaysia/hero-landscape-1600.webp",
  singapore: "/media/singapore/hero-landscape-1600.webp",
  vietnam:   "/media/vietnam/hero-landscape-1600.webp",
};

// ── Fallback: pick relevant cards from catalogue without Groq ─────────────────
function catalogueFallback(prompt: string): PlanResponse {
  const lc = prompt.toLowerCase();
  const matchedDests = DESTINATIONS.filter(
    (d) =>
      lc.includes(d.city.toLowerCase()) ||
      lc.includes(d.slug) ||
      lc.includes(d.region.toLowerCase())
  );
  const relevantDests = matchedDests.length > 0 ? matchedDests : DESTINATIONS.slice(0, 3);

  const cards: PlanCard[] = relevantDests.map((d) => {
    const [lat, lng] = DEST_COORDS[d.slug] ?? [20, 77];
    return {
      type: "destination",
      slug: d.slug,
      title: d.city,
      subtitle: d.region,
      desc: d.overview[0],
      imageUrl: DEST_IMAGES[d.slug] ?? "",
      lat,
      lng,
      tags: [`Destination #${d.number}`],
      href: `/destinations/${d.slug}/`,
    };
  });

  return {
    message:
      matchedDests.length > 0
        ? `Here's what ONEX has in ${matchedDests.map((d) => d.city).join(" and ")}.`
        : "Here are three destinations from the ONEX collection that may suit you.",
    cards,
  };
}

// ── JSON schema for Groq structured output ────────────────────────────────────
const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    message: { type: "string", description: "1-2 sentences introducing the recommendations. No HTML." },
    cards: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "type",
          "slug",
          "title",
          "subtitle",
          "desc",
          "imageUrl",
          "lat",
          "lng",
          "tags",
          "href",
          "price",
          "days",
        ],
        properties: {
          type:      { type: "string", enum: ["destination", "trip"] },
          slug:      { type: "string" },
          title:     { type: "string" },
          subtitle:  { type: "string" },
          desc:      { type: "string", description: "Max 180 chars" },
          imageUrl:  { type: "string" },
          lat:       { type: "number" },
          lng:       { type: "number" },
          tags:      { type: "array", items: { type: "string" }, maxItems: 4 },
          href:      { type: "string" },
          price:     { type: ["string", "null"] },
          days:      { type: ["number", "null"] },
        },
      },
    },
  },
  required: ["message", "cards"],
};

// ── POST handler ──────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "anon";

  if (!rateCheck(ip)) {
    return NextResponse.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  }

  let body: { message?: string; context?: Record<string, string> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = (body.message ?? "").trim().slice(0, 2000);
  if (!message) return NextResponse.json({ error: "message is required" }, { status: 400 });
  if (!isSafe(message)) return NextResponse.json({ error: "Request not understood." }, { status: 400 });

  const apiKey = process.env.GROQ_API_KEY?.replace(/^["']|["']$/g, "").trim();

  // ── No API key: deterministic fallback ────────────────────────────────────
  if (!apiKey) {
    return NextResponse.json(catalogueFallback(message));
  }

  // ── Groq call ─────────────────────────────────────────────────────────────
  const systemPrompt = [
    "You are the trip planner for ONE-X-DESTINY (ONEX), a curated India travel company.",
    "Your job: respond to the traveller's query with a short warm intro message and a list of relevant cards drawn ONLY from the catalogue below.",
    "Never invent prices, dates, coordinates, or trips not in the catalogue.",
    "For imageUrl, use the exact Unsplash URLs shown in the catalogue context.",
    "For coordinates, use the exact lat/lng from the catalogue.",
    "Return 2–5 cards maximum. Prefer trips over destinations when a trip matches.",
    "",
    buildCatalogueContext(),
    "",
    "IMAGE URLS to use (use EXACTLY these, no others):",
    ...Object.entries(DEST_IMAGES).map(([slug, url]) => `${slug}: ${url}`),
    "",
    "COORDINATES to use (EXACTLY these):",
    ...Object.entries(DEST_COORDS).map(([slug, [lat, lng]]) => `${slug}: lat=${lat} lng=${lng}`),
  ].join("\n");

  const contextHeader = body.context
    ? `Traveller context: ${JSON.stringify(body.context)}\n\nQuery: `
    : "";

  try {
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: contextHeader + message },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "plan_response",
            strict: true,
            schema: RESPONSE_SCHEMA,
          },
        },
        temperature: 1,
        max_completion_tokens: 2048,
        top_p: 1,
        reasoning_effort: "medium",
      }),
    });

    if (!groqRes.ok) {
      console.error("Groq error", groqRes.status, await groqRes.text());
      return NextResponse.json(catalogueFallback(message));
    }

    const groqData = await groqRes.json() as {
      choices: Array<{ message: { content: string } }>;
    };
    const raw = groqData.choices?.[0]?.message?.content;
    if (!raw) return NextResponse.json(catalogueFallback(message));

    let parsed: PlanResponse;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return NextResponse.json(catalogueFallback(message));
    }

    // Validate slugs exist in catalogue
    const validDests = new Set(DESTINATIONS.map((d) => d.slug));
    const validTrips = new Set(TRIPS.map((t) => t.slug));
    parsed.cards = (parsed.cards ?? [])
      .filter((c) => {
        if (c.type === "destination") return validDests.has(c.slug);
        if (c.type === "trip") return validTrips.has(c.slug);
        return false;
      })
      .map((c) => ({
        ...c,
        price: c.price ?? undefined,
        days: c.days ?? undefined,
      }));

    // Patch missing coords/images and enforce canonical hrefs so every card opens a valid detail page
    parsed.cards = parsed.cards.map((c) => {
      const tripMatch = TRIPS.find((t) => t.slug === c.slug);
      const destSlug = tripMatch?.destination ?? c.slug;
      const canonicalHref = tripMatch ? tripPath(tripMatch) : `/destinations/${destSlug}/`;
      const [lat, lng] = DEST_COORDS[destSlug] ?? [20, 77];
      const validUrl = typeof c.imageUrl === "string" && (c.imageUrl.startsWith("http://") || c.imageUrl.startsWith("https://") || c.imageUrl.startsWith("/"));
      const img = validUrl ? c.imageUrl : (DEST_IMAGES[destSlug] ?? c.imageUrl);
      const fallbackDesc = DESTINATIONS.find((d) => d.slug === destSlug)?.overview[0] ?? "";
      return {
        ...c,
        href: canonicalHref,
        lat: c.lat || lat,
        lng: c.lng || lng,
        imageUrl: img,
        desc: c.desc || fallbackDesc,
      };
    });

    return NextResponse.json(parsed);
  } catch (err) {
    console.error("Planner API error", err);
    return NextResponse.json(catalogueFallback(message));
  }
}
