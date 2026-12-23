import { createStore } from "./store";

/** Trips the guest saved, newest first. Works signed out; signing in brings in the ones kept on the account. */
export const savedStore = createStore<string[]>([], {
  key: "oxd.saved",
  read: (raw) => (Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string") : null),
});

export const withSaved = (list: string[], slug: string) => [slug, ...list.filter((s) => s !== slug)];
export const withoutSaved = (list: string[], slug: string) => list.filter((s) => s !== slug);
