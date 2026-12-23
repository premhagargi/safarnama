/**
 * One place every unexpected error goes through. Nothing is sent anywhere until
 * a reporter is set at start-up (Sentry or similar), so adding one is a single
 * line in app/_layout.tsx.
 */
export type Reporter = (error: unknown, context: Record<string, string>) => void;

let reporter: Reporter | null = null;

export function setReporter(next: Reporter | null) {
  reporter = next;
}

/** `context` names places and codes only: never a name, an email, a phone number or a booking. */
export function report(error: unknown, context: Record<string, string> = {}) {
  if (__DEV__) console.warn("[report]", context, error);
  try {
    reporter?.(error, context);
  } catch {
    /* A broken reporter must not break the app. */
  }
}
