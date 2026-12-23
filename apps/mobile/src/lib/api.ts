/**
 * The client for the site's API. Every route answers `{ success, data }` or
 * `{ success: false, error, code }`; this unwraps it, signs the request, limits
 * how long it may take, and turns any failure into words a guest can act on.
 */
import { SITE_URL } from "./site";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
  /** Worth offering the same action again as it is. */
  get retryable() {
    return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500;
  }
  get offline() {
    return this.code === "OFFLINE";
  }
}

type Json = Record<string, unknown> | unknown[];

export interface ApiOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: Json;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** One key for one thing the guest asked for. Send the same key again when retrying it. */
  idempotencyKey?: string;
}

let readToken: () => string | null = () => null;
let onSignedOut: () => void = () => {};

/** The session module plugs itself in here, so this file never reads storage. */
export function connectSession(hooks: { token: () => string | null; signedOut: () => void }) {
  readToken = hooks.token;
  onSignedOut = hooks.signedOut;
}

/** The site redirects an address without its closing slash, which costs a round trip on every call. */
export function apiUrl(path: string): string {
  const [route = "", query] = path.split("?");
  return `${SITE_URL}${route.endsWith("/") ? route : `${route}/`}${query ? `?${query}` : ""}`;
}

export function messageFor(status: number, fromServer?: string): string {
  if (status === 429) return fromServer ?? "Too many tries just now. Wait a minute, then try again.";
  if (status >= 500) return "Something went wrong on our side. Try again in a moment.";
  return fromServer ?? "That didn’t work. Try again.";
}

async function send(path: string, opts: ApiOptions): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? 15_000);
  const stop = () => controller.abort();
  opts.signal?.addEventListener("abort", stop, { once: true });
  const token = readToken();
  try {
    return await fetch(apiUrl(path), {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      // The app signs in with its own token. Leaving cookies out keeps an old one from answering for someone else.
      credentials: "omit",
      headers: {
        Accept: "application/json",
        "X-OXD-Client": "app",
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.idempotencyKey ? { "Idempotency-Key": opts.idempotencyKey } : {}),
        ...opts.headers,
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch (cause) {
    if (opts.signal?.aborted) throw cause;
    if (timedOut) throw new ApiError("This is taking too long. Check your connection and try again.", 408, "TIMEOUT");
    throw new ApiError("You’re offline. Reconnect and try again.", 0, "OFFLINE");
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", stop);
  }
}

export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const signedIn = readToken() !== null;
  const res = await send(path, opts);
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string; code?: string } | null;
  if (res.ok && json && json.success !== false) return json.data as T;
  if (res.status === 401 && signedIn && json?.code === "UNAUTHORIZED") onSignedOut();
  throw new ApiError(messageFor(res.status, json?.error), res.status, json?.code);
}

/** What to show for any failure, the unexpected ones included. */
export function explain(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Try again.";
}
