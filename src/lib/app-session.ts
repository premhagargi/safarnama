/**
 * Signing in from the phone app.
 *
 * The website keeps people signed in with a cookie. The app can't rely on one,
 * so it gets two tokens for the phone's secure storage: a short-lived access
 * token (the same kind the cookie holds, sent as `Authorization: Bearer`), and
 * a refresh token that fetches the next one. Refreshing swaps the refresh token
 * too, so a copied one stops working as soon as the real phone uses its own.
 * The database holds only fingerprints of refresh tokens.
 */
import crypto from "crypto";
import type { NextRequest } from "next/server";
import type { PrismaClient } from "@prisma/client";
import { newUnsubscribeToken } from "@/lib/newsletter/tokens";
import { isTeamRole, signToken } from "./auth";

const ACCESS_SECONDS = 60 * 60;
/** With no table to keep sessions in yet, the access token lives as long as the site's cookie and nothing refreshes it. */
const FALLBACK_SECONDS = 7 * 24 * 60 * 60;
/** Counted from the last time the app was used. */
const REFRESH_DAYS = 90;

export interface AppSessionTokens {
  accessToken: string;
  /** ISO time. */
  accessExpiresAt: string;
  refreshToken: string | null;
}

interface Person {
  id: string;
  role: string;
  scout?: { id: string } | null;
}

export const isAppClient = (req: NextRequest) => req.headers.get("x-oxd-client") === "app";

const fingerprint = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
const noTable = (e: unknown) => (e as { code?: string } | null)?.code === "P2021";
const refreshUntil = () => new Date(Date.now() + REFRESH_DAYS * 86_400_000);

function access(user: Person, seconds: number) {
  const accessToken = signToken({ sub: user.id, role: user.role, ...(user.scout ? { scoutId: user.scout.id } : {}) }, seconds);
  return { accessToken, accessExpiresAt: new Date(Date.now() + seconds * 1000).toISOString() };
}

export async function startAppSession(prisma: PrismaClient, user: Person, device: string | null): Promise<AppSessionTokens> {
  const refreshToken = crypto.randomBytes(32).toString("base64url");
  try {
    await prisma.appSession.create({
      data: { userId: user.id, tokenHash: fingerprint(refreshToken), device: device?.trim().slice(0, 60) || null, expiresAt: refreshUntil() },
    });
  } catch (e) {
    if (!noTable(e)) throw e;
    return { ...access(user, FALLBACK_SECONDS), refreshToken: null };
  }
  return { ...access(user, ACCESS_SECONDS), refreshToken };
}

/** New tokens for a good refresh token, or null when the phone has to sign in again. */
export async function refreshAppSession(prisma: PrismaClient, given: string): Promise<AppSessionTokens | null> {
  const hash = fingerprint(given);
  const session = await prisma.appSession.findFirst({
    where: { OR: [{ tokenHash: hash }, { previousHash: hash }] },
    include: { user: { select: { id: true, role: true, scout: { select: { id: true } } } } },
  });
  if (!session) return null;
  if (session.expiresAt <= new Date() || isTeamRole(session.user.role)) {
    await prisma.appSession.deleteMany({ where: { id: session.id } });
    return null;
  }
  const refreshToken = crypto.randomBytes(32).toString("base64url");
  // Only if nothing swapped it meanwhile, so two calls at once can't both leave with a token that works.
  const { count } = await prisma.appSession.updateMany({
    where: { id: session.id, tokenHash: session.tokenHash },
    data: { tokenHash: fingerprint(refreshToken), previousHash: hash, lastUsedAt: new Date(), expiresAt: refreshUntil() },
  });
  return count === 1 ? { ...access(session.user, ACCESS_SECONDS), refreshToken } : null;
}

/** The phone behind a refresh token, or null when it has been signed out. */
export async function sessionOf(prisma: PrismaClient, given: string): Promise<{ id: string; userId: string } | null> {
  const hash = fingerprint(given);
  return prisma.appSession.findFirst({ where: { OR: [{ tokenHash: hash }, { previousHash: hash }], expiresAt: { gt: new Date() } }, select: { id: true, userId: true } });
}

export async function endAppSession(prisma: PrismaClient, given: string): Promise<void> {
  const hash = fingerprint(given);
  await prisma.appSession.deleteMany({ where: { OR: [{ tokenHash: hash }, { previousHash: hash }] } });
}

/**
 * They ticked "Send me trip news by email" while proving the address is theirs.
 * Never stands in the way of signing in, and never revives an address that
 * bounced or complained.
 */
export async function wantsTripNews(prisma: PrismaClient, user: { email: string; name: string | null }): Promise<void> {
  const consent = { consentAt: new Date(), consentNote: "Ticked trip news when signing in to the app" };
  try {
    const known = await prisma.emailSubscriber.findUnique({ where: { email: user.email }, select: { id: true, status: true } });
    if (!known) await prisma.emailSubscriber.create({ data: { email: user.email, name: user.name, source: "signup", unsubscribeToken: newUnsubscribeToken(), ...consent } });
    else if (known.status === "UNSUBSCRIBED") await prisma.emailSubscriber.update({ where: { id: known.id }, data: { status: "SUBSCRIBED", unsubscribedAt: null, ...consent } });
  } catch (e) {
    console.error("[app-session] trip news", e);
  }
}
