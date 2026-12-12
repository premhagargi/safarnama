"use client";

import { useCallback, useRef } from "react";

/**
 * One idempotency key per user intent.
 *
 * `keyFor(payload)` returns the same key for the same payload, so a retry after
 * a timeout or a double click is recognised by the server and not acted on
 * twice. When the payload changes (the user edited the form), a new key is made.
 * Call `reset()` after a success so the next action is a new intent.
 */
export function useIntentKey() {
  const last = useRef<{ fingerprint: string; key: string } | null>(null);

  const keyFor = useCallback((payload: unknown): string => {
    const fingerprint = JSON.stringify(payload ?? null);
    if (last.current?.fingerprint === fingerprint) return last.current.key;
    const key = newKey();
    last.current = { fingerprint, key };
    return key;
  }, []);

  const reset = useCallback(() => {
    last.current = null;
  }, []);

  return { keyFor, reset };
}

function newKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
