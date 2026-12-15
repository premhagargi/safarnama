import { NextRequest } from "next/server";
import { signToken, signAdminToken, isTeamRole, ADMIN_COOKIE_NAME, COOKIE_NAME } from "@/lib/auth";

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

  if (options.token) {
    // Team roles sign in to the CRM with their own cookie; everyone else uses the site session.
    headers.set(
      "cookie",
      isTeamRole(options.token.role)
        ? `${ADMIN_COOKIE_NAME}=${signAdminToken(options.token)}`
        : `${COOKIE_NAME}=${signToken(options.token)}`
    );
  } else if (options.rawCookie) {
    headers.set("cookie", options.rawCookie);
  }

  return new NextRequest(url, {
    method: options.method || "GET",
    headers,
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
}
