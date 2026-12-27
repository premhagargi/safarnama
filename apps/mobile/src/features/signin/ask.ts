/** Asking someone to sign in, only when what they are doing needs it, and carrying on with it afterwards. */
import { router } from "expo-router";
import { currentGuest } from "~/lib/session";

/** One line on what signing in gets them, for the thing they were doing. */
export const WHY = {
  account: "For your bookings, documents and refunds.",
  book: "You’ll come straight back to this trip.",
  trips: "Then every trip you booked shows up here.",
  saved: "Then your saved trips are on any phone you use.",
  club: "Then we can put the Club on your name.",
  help: "Then you can see our answers and your past questions.",
  again: "You were signed out on this phone. Sign in again and you’ll carry on where you were.",
} as const;
export type Why = keyof typeof WHY;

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
