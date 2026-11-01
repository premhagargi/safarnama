/**
 * Browser-side client for the ONE-X-DESTINY API.
 *
 * Every route answers `{ success: true, data }` or `{ success: false, error, code }`
 * (see src/lib/api.ts). This unwraps that envelope, sends the httpOnly auth
 * cookie, and turns failures into a typed ApiError with a human message.
 */

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type Json = Record<string, unknown> | unknown[];

/** next.config sets trailingSlash, so a path without one costs a 308 redirect on every call. */
function slashed(p: string): string {
  const [path, query] = p.split("?");
  return (path.endsWith("/") ? path : `${path}/`) + (query ? `?${query}` : "");
}

export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: Json; headers?: Record<string, string>; signal?: AbortSignal } = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(slashed(path), {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      credentials: "include",
      headers: { ...(opts.body ? { "Content-Type": "application/json" } : {}), ...opts.headers },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("We couldn't reach the server. Check your connection and try again.", 0, "NETWORK");
  }

  let json: { success?: boolean; data?: T; error?: string; code?: string } | null = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON error body */
  }

  if (!res.ok || !json || json.success === false) {
    throw new ApiError(json?.error || `Something went wrong (${res.status}).`, res.status, json?.code);
  }
  return json.data as T;
}

/** Submit any public form to the inquiry inbox. */
export function submitInquiry(input: {
  kind: "LEAD" | "TRIP" | "PARTNER" | "SCOUT";
  name: string;
  phone?: string;
  email?: string;
  subject?: string;
  referralCode?: string;
  payload?: Record<string, unknown>;
  /** Honeypot — must stay empty. */
  company_website?: string;
}) {
  return api<{ id: string }>("/api/inquiries", { body: input });
}

/* ── Scout referral memory (plan §5A: remembered for 30 days) ───────────── */

const REF_KEY = "onex.ref";
const REF_DAYS = 30;

export function rememberReferral(code: string) {
  try {
    window.localStorage.setItem(REF_KEY, JSON.stringify({ code, until: Date.now() + REF_DAYS * 864e5 }));
    document.cookie = `onex_scout=${encodeURIComponent(code)}; Max-Age=${REF_DAYS * 86400}; Path=/; SameSite=Lax`;
  } catch {
    /* storage unavailable */
  }
}

export function getReferral(): string | null {
  try {
    const raw = window.localStorage.getItem(REF_KEY);
    if (!raw) return null;
    const { code, until } = JSON.parse(raw) as { code: string; until: number };
    if (Date.now() > until) {
      window.localStorage.removeItem(REF_KEY);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}
