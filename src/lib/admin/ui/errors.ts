import { ApiError } from "@/lib/client-api";

/**
 * Turning a failed request into words for the team.
 *
 * Admins are staff, so the server's own message is shown where it says
 * something useful. The generic defaults ("Unauthorized", "Internal server
 * error"), stack traces, database driver output and JSON never reach the
 * screen: those are replaced by a sentence that says what happened and what
 * to do next.
 */

export type ErrorKind =
  | "session"
  | "forbidden"
  | "offline"
  | "timeout"
  | "network"
  | "rate-limited"
  | "server"
  | "not-found"
  | "conflict"
  | "invalid"
  | "unknown";

/** The server's default wording for each status; our own sentence reads better. */
const GENERIC_SERVER_MESSAGES = new Set([
  "unauthorized",
  "forbidden",
  "not found",
  "bad request",
  "internal server error",
  "database not configured",
  "request cancelled.",
]);

const LOOKS_INTERNAL =
  /(\n\s+at\s)|invalid `prisma|prismaclient|\bP\d{4}\b|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|TypeError|SyntaxError|ReferenceError|Unexpected token|<html|<!doctype|^\s*[[{]/i;

/** The message as given, or "" when it is empty, generic or looks like internals. */
function readable(message: string | undefined): string {
  const text = (message ?? "").trim();
  if (!text || text.length > 400) return "";
  if (GENERIC_SERVER_MESSAGES.has(text.toLowerCase())) return "";
  if (/^Something went wrong \(\d+\)\.?$/.test(text)) return "";
  if (LOOKS_INTERNAL.test(text)) return "";
  return text;
}

/** Free text from a server (a health check's reason, a gateway's failure note), or `fallback` if it isn't fit to show. */
export function plainText(message: string | undefined | null, fallback: string): string {
  return readable(message ?? undefined) || fallback;
}

export function errorKind(err: unknown): ErrorKind {
  if (!(err instanceof ApiError)) return "unknown";
  if (err.code === "TIMEOUT" || err.status === 408) return "timeout";
  if (err.code === "OFFLINE") return "offline";
  if (err.code === "NETWORK" || err.status === 0) return "network";
  if (err.status === 401 && err.code !== "INVALID_CREDENTIALS") return "session";
  if (err.status === 403) return "forbidden";
  if (err.status === 404) return "not-found";
  if (err.status === 409) return "conflict";
  if (err.status === 429) return "rate-limited";
  if (err.status >= 500) return "server";
  if (err.status >= 400) return "invalid";
  return "unknown";
}

/** The CRM's own sign-in has ended (expired, signed out elsewhere, or the account was removed). */
export function isSessionExpired(err: unknown): boolean {
  return errorKind(err) === "session";
}

/**
 * True when the request may have reached the server before the answer was
 * lost (a timeout, a dropped connection, a gateway timeout). The action might
 * have happened, so the copy has to say "check before trying again".
 */
export function outcomeUnknown(err: unknown): boolean {
  const kind = errorKind(err);
  if (kind === "timeout" || kind === "network") return true;
  return err instanceof ApiError && (err.status === 502 || err.status === 504);
}

const KIND_MESSAGES: Partial<Record<ErrorKind, string>> = {
  session: "Your sign-in has ended. Sign in again to carry on.",
  forbidden: "Your admin role can't do this. Ask a super admin to do it, or to change your role.",
  "not-found": "It isn't there any more. It may have been deleted or moved. Refresh and try again.",
  conflict: "Someone changed this a moment ago. Refresh to see the latest, then try again.",
  "rate-limited": "Too many requests in a short time. Wait a minute, then try again.",
  server: "The server ran into a problem. Try again in a moment. If it keeps happening, check the server logs.",
  invalid: "The server didn't accept that. Check what you entered and try again.",
};

/** The server's own message where it is readable, otherwise a plain sentence for the kind of failure. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Try again."): string {
  if (err instanceof ApiError) {
    const kind = errorKind(err);
    if (kind === "session") return KIND_MESSAGES.session!;
    // Timeouts and lost connections already carry plain words from client-api.
    return readable(err.message) || KIND_MESSAGES[kind] || fallback;
  }
  if (err instanceof Error) return readable(err.message) || fallback;
  return fallback;
}

/** True when an endpoint is not deployed yet (404) — used to hide optional sections. */
export function isNotFound(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}
