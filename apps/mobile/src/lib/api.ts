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
  /** A form with a file in it, in place of `body`. */
  form?: FormData;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** One key for one thing the guest asked for. Send the same key again when retrying it. */
  idempotencyKey?: string;
  /** For signing in and refreshing, which happen without a session. */
  anonymous?: boolean;
  /** For the one route that answers without the usual `{ success, data }` around it. */
  bare?: boolean;
}

interface SessionHooks {
  /** A token good for this call, fetched anew when the last one is about to run out. Null when signed out. */
  token: () => Promise<string | null>;
  /** The site refused the token. Resolves to a new one, or null once the guest is signed out. */
  renew: () => Promise<string | null>;
}

const nobody: SessionHooks = { token: async () => null, renew: async () => null };
let session = nobody;

/** The session module plugs itself in here, so this file never reads storage. */
export function connectSession(hooks: SessionHooks | null) {
  session = hooks ?? nobody;
}

/** The site redirects an address without its closing slash, which costs a round trip on every call. */
export function apiUrl(path: string): string {
  const [route = "", query] = path.split("?");
  return `${SITE_URL}${route.endsWith("/") ? route : `${route}/`}${query ? `?${query}` : ""}`;
}

/** The site's stock answers, which say nothing a guest can act on. */
const STOCK = new Set(["bad request", "unauthorized", "forbidden", "not found", "internal server error"]);

/**
 * The site's own words, when they read like a sentence for a guest: "That file is over 3.5 MB."
 * Field names ("leadPhone is required"), codes, markup and stock answers come back undefined.
 */
export function plainWords(text: string | undefined): string | undefined {
  const t = text?.trim();
  if (!t || t.length > 200) return undefined;
  if (STOCK.has(t.toLowerCase().replace(/[.!]$/, ""))) return undefined;
  if (!/^[A-Z0-9“"‘']/.test(t)) return undefined;
  if (/[{}<>[\]`\\]|[a-z][A-Z]|\w_\w|\bnull\b|\bundefined\b|\bError\b|\bnot found\b|\(it is /.test(t)) return undefined;
  return t;
}

/** "Wait 432s" from the site, in minutes. */
function waitFor(seconds: number) {
  return seconds <= 90 ? `Too many tries. Wait ${seconds} seconds, then try again.` : `Too many tries. Wait ${Math.ceil(seconds / 60)} minutes, then try again.`;
}

export function messageFor(status: number, fromServer?: string): string {
  const said = plainWords(fromServer);
  if (status === 429) {
    const seconds = Number(/(\d+)\s*s\b/.exec(fromServer ?? "")?.[1]);
    return seconds ? waitFor(seconds) : (said ?? "Too many tries just now. Wait a minute, then try again.");
  }
  // "Notifications aren’t switched on yet" is ours to say; a crash is not.
  if (status === 503 && said) return said;
  if (status >= 500) return "Something went wrong on our side. Try again in a moment.";
  if (status === 401) return said ?? "You’ve been signed out. Sign in again to carry on.";
  if (status === 403) return said ?? "This isn’t open to your account. Sign in with the email you booked with.";
  if (status === 404) return said ?? "We couldn’t find that. It may have changed, so go back and open it again.";
  if (status === 413) return said ?? "That file is too big. Choose a smaller one.";
  return said ?? "That didn’t work. Try again.";
}

async function send(path: string, opts: ApiOptions, token: string | null): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? 15_000);
  const stop = () => controller.abort();
  opts.signal?.addEventListener("abort", stop, { once: true });
  try {
    return await fetch(apiUrl(path), {
      method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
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
      body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined),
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
  const token = opts.anonymous ? null : await session.token();
  let res = await send(path, opts, token);
  if (res.status === 401 && token) {
    // Refused before anything was done, so asking again with a new token repeats nothing.
    const next = await session.renew();
    if (next) res = await send(path, opts, next);
  }
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string; code?: string } | null;
  if (res.ok && json && json.success !== false) return (opts.bare ? json : json.data) as T;
  throw new ApiError(messageFor(res.status, json?.error), res.status, json?.code);
}

/** What to show for any failure, the unexpected ones included. */
export function explain(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Try again.";
}

/** For a file the phone downloads by itself, outside `api`. */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await session.token();
  return { "X-OXD-Client": "app", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}
