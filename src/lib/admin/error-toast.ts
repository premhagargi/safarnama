import { toast } from "sonner";
import { errorMessage, isSessionExpired, outcomeUnknown } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";

export const SESSION_TOAST_ID = "admin-session-ended";

type ErrorToastOptions = {
  /** Used when the server gave nothing readable. */
  fallback?: string;
  /** What is true now that it failed, e.g. "The booking is still confirmed." */
  state?: string;
  /**
   * When the answer was lost (timeout, dropped connection) the action may have
   * happened. Say what to check, e.g. "Open the booking to see if the refund
   * is there before trying again."
   */
  ifUnsure?: string;
  /** Adds a "Try again" button to the toast. */
  retry?: () => void;
  /** Reuse one toast for repeated failures of the same thing. */
  id?: string | number;
};

/**
 * The one way the CRM reports a failed action: a title that says what didn't
 * happen, then the reason in plain words and what is true now.
 *
 *   toastError("Couldn't send the refund", err, { state: "The booking stays cancelled." })
 *
 * An ended sign-in shows a single "sign in again" toast and raises the session
 * signal, so the shell can ask for the password without losing the page.
 */
export function toastError(title: string, err: unknown, opts: ErrorToastOptions = {}): void {
  if (isSessionExpired(err)) {
    reportIfSessionExpired(err);
    toast.error("Your sign-in has ended", {
      id: SESSION_TOAST_ID,
      description: `${title}. Sign in again, then try once more. What you typed is still here.`,
    });
    return;
  }
  const unsure = outcomeUnknown(err);
  const parts = [errorMessage(err, opts.fallback)];
  if (unsure && opts.ifUnsure) parts.push(opts.ifUnsure);
  else if (opts.state) parts.push(opts.state);
  toast.error(title, {
    id: opts.id,
    description: parts.join(" "),
    duration: 8000,
    action: opts.retry ? { label: "Try again", onClick: opts.retry } : undefined,
  });
}
