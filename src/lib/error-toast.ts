"use client";

import { toast } from "sonner";
import { guestMessage, isSignedOut } from "./client-api";

/**
 * The one way guest screens report a failed action: a specific title ("Couldn't
 * save Riya's passport"), a plain reason from `guestMessage`, and a Try again
 * button when the action can simply be repeated.
 *
 * A sign-in that ran out is told once by the session store, so it isn't
 * toasted again here.
 */
export function toastError(
  title: string,
  err: unknown,
  opts: { retry?: () => void; fallback?: string; id?: string } = {}
): string {
  const description = guestMessage(err, opts.fallback);
  if (isSignedOut(err)) return description;
  toast.error(title, {
    id: opts.id,
    description,
    action: opts.retry ? { label: "Try again", onClick: opts.retry } : undefined,
  });
  return description;
}
