import { createStore } from "./store";

/** Trips the guest saved, newest first. Works signed out; signing in brings in the ones kept on the account. */
export const savedStore = createStore<string[]>([], {
  key: "oxd.saved",
  read: (raw) => (Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string") : null),
});

export const withSaved = (list: string[], slug: string) => [slug, ...list.filter((s) => s !== slug)];
export const withoutSaved = (list: string[], slug: string) => list.filter((s) => s !== slug);

/** A line the guest wrote to themselves on a trip they kept, by trip. The site keeps 200 letters. */
export const NOTE_MOST = 200;
export const noteStore = createStore<Record<string, string>>({}, {
  key: "oxd.saved.notes",
  read: (raw) => (raw && typeof raw === "object" && !Array.isArray(raw) ? Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string")) : null),
});

export function withNote(all: Record<string, string>, slug: string, note: string): Record<string, string> {
  const text = note.trim().slice(0, NOTE_MOST);
  const { [slug]: _, ...rest } = all;
  return text ? { ...rest, [slug]: text } : rest;
}
