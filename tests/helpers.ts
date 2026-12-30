import { NextRequest } from "next/server";
import { signToken, signAdminToken, isTeamRole, ADMIN_COOKIE_NAME, COOKIE_NAME } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";

export function createMockRequest(
  path: string,
  options: {
    method?: string;
    body?: any;
    token?: { sub: string; role: string; scoutId?: string };
    rawCookie?: string;
    searchParams?: Record<string, string>;
    /** Writes carry a fresh key by default, as the real clients send one. Pass null to send none. */
    idempotencyKey?: string | null;
  } = {}
): NextRequest {
  const url = new URL(`http://localhost:3000${path}`);
  if (options.searchParams) {
    for (const [k, v] of Object.entries(options.searchParams)) {
      url.searchParams.set(k, v);
    }
  }

  const headers = new Headers();
  headers.set("content-type", "application/json");
  const method = options.method || "GET";
  const key =
    options.idempotencyKey === undefined
      ? method === "GET" ? null : `test-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      : options.idempotencyKey;
  if (key) headers.set("idempotency-key", key);

  const cookies: string[] = [];
  if (options.token) {
    // Team roles sign in to the CRM with their own cookie; everyone else uses the site session.
    cookies.push(
      isTeamRole(options.token.role)
        ? `${ADMIN_COOKIE_NAME}=${signAdminToken(options.token)}`
        : `${COOKIE_NAME}=${signToken(options.token)}`
    );
  }
  if (options.rawCookie) cookies.push(options.rawCookie);
  if (cookies.length) headers.set("cookie", cookies.join("; "));

  return new NextRequest(url, {
    method: options.method || "GET",
    headers,
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
}

/**
 * A guest's site account, made if it isn't there yet. While checkout is the demo,
 * booking needs a signed-in account, so tests book as one.
 */
export async function memberToken(email: string): Promise<{ sub: string; role: string }> {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database not configured");
  const normalised = email.trim().toLowerCase();
  const user = await prisma.user.upsert({
    where: { email: normalised },
    update: {},
    create: { email: normalised, name: "Test guest", role: "MEMBER" },
    select: { id: true },
  });
  return { sub: user.id, role: "MEMBER" };
}

/** POST /api/bookings as the account of the booking's lead email (or a fixture account). */
export async function bookingRequest(options: Parameters<typeof createMockRequest>[1] & { anonymous?: boolean } = {}): Promise<NextRequest> {
  const { anonymous, ...rest } = options;
  const email = typeof rest.body?.leadEmail === "string" && rest.body.leadEmail.trim() ? rest.body.leadEmail : "fixture-guest@test.local";
  const token = anonymous || rest.token ? rest.token : await memberToken(email);
  // Every booking names each traveller with an age, and ticks insurance abroad. Fill both for
  // tests that aren't about them; a test that sends its own keeps its own.
  const body = rest.body ? { ...rest.body } : undefined;
  if (body) {
    const n = typeof body.travellers === "number" ? body.travellers : 1;
    if (!("manifest" in body)) {
      body.manifest = Array.from({ length: n }, (_, i) => ({ fullName: i === 0 && typeof body.leadName === "string" && body.leadName.trim().length >= 2 ? body.leadName : `Traveller ${i + 1}`, age: 30 }));
    }
    if (!("insuranceConfirmed" in body)) body.insuranceConfirmed = true;
  }
  return createMockRequest("/api/bookings", { method: "POST", ...rest, ...(body ? { body } : {}), ...(token ? { token } : {}) });
}
