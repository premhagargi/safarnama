import { POLICY_VERSION } from "@/lib/policy";

/**
 * Browser-side client for the One X Destiny API.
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

/** Merge an optional caller AbortSignal with an automatic timeout controller. */
function buildTimeoutSignal(external?: AbortSignal, timeoutMs = 15000) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
  }, timeoutMs);

  const onExternalAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) {
      controller.abort(external.reason);
    } else {
      external.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    wasTimedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      external?.removeEventListener("abort", onExternalAbort);
    },
  };
}

function networkErrorMessage(timedOut: boolean) {
  if (timedOut) {
    return {
      msg: "The request took too long to respond. Please check your connection and try again.",
      status: 408,
      code: "TIMEOUT",
    };
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      msg: "You appear to be offline. Reconnect to the internet and try again.",
      status: 0,
      code: "OFFLINE",
    };
  }
  return {
    msg: "We couldn't reach the server. Check your connection and try again.",
    status: 0,
    code: "NETWORK",
  };
}

function httpErrorMessage(status: number, serverMsg?: string) {
  if (serverMsg) return serverMsg;
  if (status === 429) return "Too many requests right now. Please wait a moment and try again.";
  if (status >= 502 && status <= 504) return "Our servers are temporarily busy. Please try again in a moment.";
  return `Something went wrong (${status}).`;
}

/**
 * Fetch any JSON endpoint with an enforced timeout, offline detection, and safe JSON parsing.
 */
export async function fetchJsonWithTimeout<T = unknown>(
  path: string,
  opts: {
    method?: string;
    body?: Json;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const { signal, wasTimedOut, cleanup } = buildTimeoutSignal(opts.signal, opts.timeoutMs ?? 15000);
  let res: Response;
  try {
    res = await fetch(slashed(path), {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      credentials: "include",
      headers: { ...(opts.body ? { "Content-Type": "application/json" } : {}), ...opts.headers },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal,
      cache: "no-store",
    });
  } catch (err) {
    cleanup();
    if (opts.signal?.aborted && !wasTimedOut()) {
      throw new ApiError("Request cancelled.", 499, "ABORTED");
    }
    const isTimeout = wasTimedOut() || (err instanceof DOMException && err.name === "TimeoutError");
    const info = networkErrorMessage(isTimeout);
    throw new ApiError(info.msg, info.status, info.code);
  } finally {
    cleanup();
  }

  let json: (Record<string, unknown> & { error?: string; code?: string }) | null = null;
  try {
    json = (await res.json()) as Record<string, unknown> & { error?: string; code?: string };
  } catch {
    /* non-JSON body */
  }

  if (!res.ok || !json) {
    throw new ApiError(httpErrorMessage(res.status, json?.error), res.status, json?.code);
  }
  return json as T;
}

export async function api<T = unknown>(
  path: string,
  opts: {
    method?: string;
    body?: Json;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeoutMs?: number;
    /** One key per user intent; re-send the same key when retrying (see useIntentKey). */
    idempotencyKey?: string;
  } = {}
): Promise<T> {
  const { signal, wasTimedOut, cleanup } = buildTimeoutSignal(opts.signal, opts.timeoutMs ?? 15000);
  let res: Response;
  try {
    res = await fetch(slashed(path), {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      credentials: "include",
      headers: {
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(opts.idempotencyKey ? { "Idempotency-Key": opts.idempotencyKey } : {}),
        ...opts.headers,
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal,
      cache: "no-store",
    });
  } catch (err) {
    cleanup();
    if (opts.signal?.aborted && !wasTimedOut()) {
      throw new ApiError("Request cancelled.", 499, "ABORTED");
    }
    const isTimeout = wasTimedOut() || (err instanceof DOMException && err.name === "TimeoutError");
    const info = networkErrorMessage(isTimeout);
    throw new ApiError(info.msg, info.status, info.code);
  } finally {
    cleanup();
  }

  let json: { success?: boolean; data?: T; error?: string; code?: string } | null = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON error body */
  }

  if (!res.ok || !json || json.success === false) {
    throw new ApiError(httpErrorMessage(res.status, json?.error), res.status, json?.code);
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
  // Every form that calls this has the consent tick; record which policy it was for.
  const body = { ...input, payload: { ...input.payload, consent: POLICY_VERSION } };
  return api<{ id: string }>("/api/inquiries", { body, idempotencyKey: inquiryKeyFor(body) });
}

/**
 * The same form contents always reuse one key for this page visit, so a double
 * click, a retry after a timeout, or sending the identical form twice lands as
 * one enquiry. Changing any field makes a new key.
 */
const inquiryKeys = new Map<string, string>();
export function inquiryKeyFor(body: unknown): string {
  const fingerprint = JSON.stringify(body ?? null);
  let key = inquiryKeys.get(fingerprint);
  if (!key) {
    key =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    inquiryKeys.set(fingerprint, key);
  }
  return key;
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
