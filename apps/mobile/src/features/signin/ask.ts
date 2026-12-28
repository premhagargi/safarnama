/** Asking someone to sign in, only when what they are doing needs it, and carrying on with it afterwards. */
import { router } from "expo-router";
import { currentGuest } from "~/lib/session";

/** What the guest was doing. The page itself stays the same for all of them: people are there to sign in. */
export type Why = "account" | "book" | "trips" | "saved" | "club" | "help" | "again";
export const AGAIN = "You were signed out on this phone. We’ll email you a new code.";

let next: (() => void) | null = null;

/** Runs `then` straight away when someone is signed in, or right after they sign in. Closing the drawer drops it. */
export function withGuest(why: Why, then?: () => void) {
  if (currentGuest()) {
    then?.();
    return;
  }
  next = then ?? null;
  router.push({ pathname: "/sign-in", params: { why } });
}

export function takeNext(): (() => void) | undefined {
  const then = next ?? undefined;
  next = null;
  return then;
}
