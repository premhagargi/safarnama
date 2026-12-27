import { isSessionExpired } from "@/lib/admin/ui/errors";

/**
 * A tiny signal for "the CRM sign-in has ended". Any failed request can raise
 * it; the admin shell listens and asks the admin to sign in again on top of
 * the page, so drafts and half-filled forms underneath are kept.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Raise the signal when `err` is an ended session. Returns whether it was. */
export function reportIfSessionExpired(err: unknown): boolean {
  if (!isSessionExpired(err)) return false;
  listeners.forEach((listener) => listener());
  return true;
}
