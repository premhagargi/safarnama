import { createStore } from "~/lib/store";
import { GOOD_FOR } from "./words";

/**
 * A code that is on its way. Kept on the phone, because reading it means
 * leaving for the mail app, and a phone short of memory may close this one.
 * Times are clock times, so the countdown is right however long that takes.
 */
export interface Waiting {
  email: string;
  challengeToken: string;
  sentAt: number;
  tripNews: boolean;
}

export const waitingStore = createStore<Waiting | null>(null, {
  key: "oxd.code",
  read: (raw) => {
    const w = raw as Waiting | null;
    return w && typeof w.challengeToken === "string" && Date.now() - w.sentAt < GOOD_FOR ? w : null;
  },
});

/** The last address that signed in here, to save typing it again. */
export const lastEmailStore = createStore("", { key: "oxd.email", read: (raw) => (typeof raw === "string" ? raw : null) });
