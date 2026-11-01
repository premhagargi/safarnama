import { NextRequest } from "next/server";
import { signToken, COOKIE_NAME } from "@/lib/auth";

export function createMockRequest(
  path: string,
  options: {
    method?: string;
    body?: any;
    token?: { sub: string; role: string; scoutId?: string };
    rawCookie?: string;
    searchParams?: Record<string, string>;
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

  if (options.token) {
    const jwt = signToken(options.token);
    headers.set("cookie", `${COOKIE_NAME}=${jwt}`);
  } else if (options.rawCookie) {
    headers.set("cookie", options.rawCookie);
  }

  return new NextRequest(url, {
    method: options.method || "GET",
    headers,
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
}
