import { createStore } from "~/lib/store";

const MOST = 5;
/** The last few things looked for, on this phone only. */
export const recentStore = createStore<string[]>([], { key: "oxd.searches", read: (raw) => (Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string").slice(0, MOST) : null) });

export function remember(raw: string) {
  const text = raw.trim();
  if (text.length < 2) return;
  recentStore.set((now) => [text, ...now.filter((r) => r.toLowerCase() !== text.toLowerCase())].slice(0, MOST));
}
