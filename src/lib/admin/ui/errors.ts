import { ApiError } from "@/lib/client-api";

/** The server's own message where there is one, so admins see why it failed. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (err instanceof ApiError || err instanceof Error) return err.message || fallback;
  return fallback;
}

/** True when an endpoint is not deployed yet (404) — used to hide optional sections. */
export function isNotFound(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}
