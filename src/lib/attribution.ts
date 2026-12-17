/**
 * Where a booking or enquiry came from.
 *
 * Each arrival is stored as a Visit against a random id in an HTTP-only cookie.
 * When that visitor books or enquires, the server copies the first visit and
 * the last one that wasn't direct onto an Attribution row. Nothing here may
 * ever stop a booking: every failure is logged and swallowed.
 */
import crypto from "crypto";
import type { NextRequest } from "next/server";
import type { PrismaClient } from "@prisma/client";
import { cleanSource, cleanTag, DIRECT } from "./campaign-sources";
import { isMissingTable } from "./idempotency";

export const VISITOR_COOKIE = "oxd_vid";
export const VISITOR_DAYS = 30;
const DAY = 86_400_000;
const VISITOR_ID = /^[a-f0-9]{32}$/;
/** The same arrival reported twice (a second tab, a reload) counts once. */
const SAME_VISIT_MS = 30 * 60_000;
/** Visits that led nowhere are cleared after 13 months. */
const KEEP_DAYS = 396;

const BOT =
  /(?<!cu)bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebookcatalog|whatsapp\/|telegrambot|preview|embedly|headless|lighthouse|pagespeed|monitor|uptime|curl\/|wget|python|axios|node-fetch|go-http|java\/|okhttp/i;

/** Crawlers, link previews and scripts. No user agent at all counts as one. */
export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT.test(userAgent);
}

export function readVisitorId(req: NextRequest): string | null {
  const id = req.cookies.get(VISITOR_COOKIE)?.value;
  return id && VISITOR_ID.test(id) ? id : null;
}

export const newVisitorId = () => crypto.randomBytes(16).toString("hex");

export interface Touch {
  source: string;
  medium: string;
  campaign: string | null;
  content: string | null;
  linkCode: string | null;
  referrerHost: string | null;
}

const REFERRERS: Array<[RegExp, string, string]> = [
  [/(^|\.)google\.[a-z.]+$/, "google", "organic"],
  [/(^|\.)bing\.com$/, "bing", "organic"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo", "organic"],
  [/(^|\.)yahoo\.[a-z.]+$/, "yahoo", "organic"],
  [/(^|\.)instagram\.com$/, "instagram", "social"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook", "social"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube", "social"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin", "social"],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "x", "social"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp", "message"],
];

function hostOf(url: unknown): string | null {
  if (typeof url !== "string" || !url) return null;
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "").slice(0, 120) || null;
  } catch {
    return null;
  }
}

/**
 * Works out where an arrival came from: UTMs first, then ad-click ids, then the
 * referrer. Null means it is the visitor moving around our own site.
 */
export function readTouch(search: string, referrer: unknown, ownHost: string): Touch | null {
  const sp = new URLSearchParams(search);
  const referrerHost = hostOf(referrer);
  const base = { campaign: null, content: null, linkCode: null, referrerHost };

  const source = cleanSource(sp.get("utm_source"));
  if (source) {
    return {
      source,
      medium: cleanTag(sp.get("utm_medium")) ?? "unknown",
      campaign: cleanTag(sp.get("utm_campaign")),
      content: cleanTag(sp.get("utm_content")),
      linkCode: cleanTag(sp.get("utm_id")),
      referrerHost,
    };
  }
  if (sp.has("gclid") || sp.has("gbraid") || sp.has("wbraid")) return { ...base, source: "google", medium: "paid" };

  if (referrerHost) {
    if (referrerHost === ownHost.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "")) return null;
    for (const [re, src, medium] of REFERRERS) if (re.test(referrerHost)) return { ...base, source: src, medium };
    return { ...base, source: referrerHost.slice(0, 60), medium: "referral" };
  }
  if (sp.has("fbclid")) return { ...base, source: "facebook", medium: "social" };
  return { ...base, source: DIRECT, medium: "none" };
}

export async function recordVisit(prisma: PrismaClient, visitorId: string, touch: Touch, landingPath: string): Promise<void> {
  const last = await prisma.visit.findFirst({ where: { visitorId }, orderBy: { createdAt: "desc" } });
  const recent = last && Date.now() - last.createdAt.getTime() < SAME_VISIT_MS;
  if (
    recent &&
    (touch.source === DIRECT ||
      (last.source === touch.source && last.medium === touch.medium && last.campaign === touch.campaign && last.linkCode === touch.linkCode))
  ) {
    return;
  }
  await prisma.visit.create({ data: { visitorId, ...touch, landingPath: landingPath.slice(0, 200) } });
}

/** Saves which visit led to this booking or enquiry. Never throws. */
export async function recordConversion(
  prisma: PrismaClient,
  req: NextRequest,
  kind: "BOOKING" | "INQUIRY",
  refId: string
): Promise<void> {
  try {
    const visitorId = readVisitorId(req);
    if (!visitorId) return;
    const since = new Date(Date.now() - VISITOR_DAYS * DAY);
    const [first, lastKnown, lastAny] = await Promise.all([
      prisma.visit.findFirst({ where: { visitorId }, orderBy: { createdAt: "asc" } }),
      prisma.visit.findFirst({ where: { visitorId, source: { not: DIRECT }, createdAt: { gte: since } }, orderBy: { createdAt: "desc" } }),
      prisma.visit.findFirst({ where: { visitorId }, orderBy: { createdAt: "desc" } }),
    ]);
    const last = lastKnown ?? lastAny;
    if (!first || !last) return;
    await prisma.attribution.create({
      data: {
        kind,
        refId,
        visitorId,
        firstSource: first.source,
        firstMedium: first.medium,
        firstCampaign: first.campaign,
        firstLinkCode: first.linkCode,
        firstAt: first.createdAt,
        lastSource: lastKnown ? last.source : DIRECT,
        lastMedium: lastKnown ? last.medium : "none",
        lastCampaign: lastKnown?.campaign ?? null,
        lastLinkCode: lastKnown?.linkCode ?? null,
        lastLanding: last.landingPath,
        lastAt: last.createdAt,
      },
    });
  } catch (e) {
    if (!isMissingTable(e)) console.error(`[attribution] ${kind} ${refId} not recorded`, e);
  }
}

export interface CameFrom {
  source: string;
  medium: string;
  campaign: string | null;
  landing: string;
  at: string;
  first: { source: string; medium: string; campaign: string | null; at: string };
}

/** What the CRM drawers show, by booking or enquiry id. Empty before the database update. */
export async function cameFromFor(prisma: PrismaClient, kind: "BOOKING" | "INQUIRY", ids: string[]): Promise<Map<string, CameFrom>> {
  const map = new Map<string, CameFrom>();
  if (!ids.length) return map;
  try {
    for (const a of await prisma.attribution.findMany({ where: { kind, refId: { in: ids } } })) {
      map.set(a.refId, {
        source: a.lastSource,
        medium: a.lastMedium,
        campaign: a.lastCampaign,
        landing: a.lastLanding,
        at: a.lastAt.toISOString(),
        first: { source: a.firstSource, medium: a.firstMedium, campaign: a.firstCampaign, at: a.firstAt.toISOString() },
      });
    }
  } catch (e) {
    if (!isMissingTable(e)) console.error("[attribution] lookup failed", e);
  }
  return map;
}

/** Clears visits older than 13 months, keeping those of anyone who booked or enquired. */
export async function purgeOldVisits(prisma: PrismaClient): Promise<number> {
  const before = new Date(Date.now() - KEEP_DAYS * DAY);
  return prisma.$executeRaw`
    DELETE FROM "Visit" v WHERE v."createdAt" < ${before}
    AND NOT EXISTS (SELECT 1 FROM "Attribution" a WHERE a."visitorId" = v."visitorId")`;
}

/** Today in India, YYYY-MM-DD. */
export const indiaDay = (at = new Date()) => at.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
