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
  return statusMessage(status);
}

/** A plain sentence for an HTTP status, for when the server gave no message of its own. */
function statusMessage(status: number): string {
  if (status === 401) return "Your sign-in has ended. Sign in again to carry on.";
  if (status === 403) return "This isn't open to your account.";
  if (status === 404) return "We couldn't find that. It may have moved or been removed.";
  if (status === 408) return "That took too long. Check your connection and try again.";
  if (status === 413) return "That file is too large. Choose a smaller one.";
  if (status === 429) return "Too many tries in a short time. Wait a minute and try again.";
  if (status >= 502 && status <= 504) return "Our servers are busy right now. Try again in a moment.";
  if (status >= 500) return "Something went wrong on our side. Try again in a moment.";
  return "That didn't go through. Try again.";
}

/**
 * The words our routes fall back on (see src/lib/api.ts) and checks written
 * for developers. They read fine in the CRM, not to a guest.
 */
const TECHNICAL = /^(unauthorized|forbidden|not found|bad request|internal server error|invalid request body|send a json body|request body required|user not found|unknown action\.?)$/i;
const DEVELOPER_WORDING = /\b[a-z]+[A-Z]\w*\b|\b[A-Z]{2,}_[A-Z_]+\b|\bmust be (an? )?(integer|iso|string|text)\b/;

/**
 * What to tell a guest about any failure: the server's own sentence when it is
 * written for people, otherwise a plain one for the status. Never a code,
 * stack or JSON.
 */
export function guestMessage(err: unknown, fallback = "That didn't go through. Try again."): string {
  if (err instanceof ApiError) {
    if (err.code === "ABORTED") return fallback;
    const msg = err.message.trim();
    if (err.status === 401 && (err.code === "UNAUTHORIZED" || TECHNICAL.test(msg))) return statusMessage(401);
    if (!msg || TECHNICAL.test(msg) || DEVELOPER_WORDING.test(msg)) {
      return err.status ? statusMessage(err.status) : fallback;
    }
    return msg;
  }
  return fallback;
}

/** True when the failure was the guest's own session running out. */
export function isSignedOut(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401 && err.code === "UNAUTHORIZED";
}

/** Fired on window when a signed-in call comes back 401; the session store listens. */
export const SESSION_ENDED_EVENT = "oxd:session-ended";

function noteSignedOut(path: string, status: number, code?: string) {
  if (status !== 401 || code !== "UNAUTHORIZED" || typeof window === "undefined") return;
  // Signing in, and the CRM, have their own handling.
  if (path.startsWith("/api/auth/") || path.startsWith("/api/admin/")) return;
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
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
    noteSignedOut(path, res.status, json?.code);
    throw new ApiError(httpErrorMessage(res.status, json?.error), res.status, json?.code);
  }
  return json.data as T;
}

/**
 * Send a multipart form (file uploads) to an API route, with the same timeout,
 * offline detection and error shape as `api`. Uploads get longer by default.
 */
export async function apiUpload<T = unknown>(
  path: string,
  form: FormData,
  opts: { method?: string; signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<T> {
  const { signal, wasTimedOut, cleanup } = buildTimeoutSignal(opts.signal, opts.timeoutMs ?? 60_000);
  let res: Response;
  try {
    res = await fetch(slashed(path), { method: opts.method ?? "POST", credentials: "include", body: form, signal, cache: "no-store" });
  } catch (err) {
    if (opts.signal?.aborted && !wasTimedOut()) throw new ApiError("Request cancelled.", 499, "ABORTED");
    const info = networkErrorMessage(wasTimedOut() || (err instanceof DOMException && err.name === "TimeoutError"));
    throw new ApiError(info.msg, info.status, info.code);
  } finally {
    cleanup();
  }
  let json: { success?: boolean; data?: T; error?: string; code?: string } | null = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON body, e.g. the host refusing a large upload */
  }
  if (!res.ok || !json || json.success === false) {
    noteSignedOut(path, res.status, json?.code);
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
