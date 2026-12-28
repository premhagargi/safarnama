/**
 * Keeps saved trips the same on the account and on this phone.
 *
 * The phone answers first. What the site hasn't heard yet waits in `owed`,
 * kept on the phone, and goes out on the next tap, sign-in, or return to the
 * app. The last word on each trip wins, so nothing flips back.
 */
import { AppState } from "react-native";
import { api, ApiError } from "./api";
import { report } from "./report";
import { noteStore, savedStore, withNote, withSaved, withoutSaved } from "./saved";
import { currentGuest } from "./session";
import { createStore } from "./store";

type Owed = Record<string, "save" | "remove" | "note">;
const owedStore = createStore<Owed>({}, { key: "oxd.saved.owed", read: (raw) => (raw && typeof raw === "object" ? (raw as Owed) : null) });

const settle = (slug: string, sent: Owed[string]) =>
  owedStore.set((now) => {
    // Tapped again while this was on its way: that newer tap still has to go.
    if (now[slug] !== sent) return now;
    const { [slug]: _, ...rest } = now;
    return rest;
  });

let sending: Promise<void> | null = null;

/** Sends what is waiting, one at a time. Stops quietly with no signal and picks up later. */
export function flushSaved(): Promise<void> {
  sending ??= (async () => {
    await owedStore.ready;
    while (currentGuest()) {
      const [slug, act] = Object.entries(owedStore.get())[0] ?? [];
      if (!slug || !act) break;
      try {
        if (act === "note") await api("/api/user/favourites", { body: { tripSlug: slug } }).then(() => api(`/api/user/favourites/${encodeURIComponent(slug)}`, { method: "PATCH", body: { note: noteStore.get()[slug] ?? null } }));
        else if (act === "save") await api("/api/user/favourites", { body: { tripSlug: slug } });
        else await api(`/api/user/favourites/${encodeURIComponent(slug)}`, { method: "DELETE" });
      } catch (e) {
        // Already gone, or a trip we no longer run: there is nothing left to send.
        const settled = e instanceof ApiError && (e.status === 404 || e.status === 400);
        if (!settled) break;
      }
      settle(slug, act);
    }
  })()
    .catch((e) => report(e, { where: "saved.flush" }))
    .finally(() => {
      sending = null;
    });
  return sending;
}

export function setSaved(slug: string, on: boolean) {
  savedStore.set((now) => (on ? withSaved(now, slug) : withoutSaved(now, slug)));
  if (!currentGuest()) return;
  owedStore.set((now) => ({ ...now, [slug]: !on ? "remove" : noteStore.get()[slug] ? "note" : "save" }));
  void flushSaved();
}

/** The guest's own line on a trip they kept. Goes to the account too, so it is there on the site. */
export function setNote(slug: string, note: string) {
  noteStore.set((now) => withNote(now, slug, note));
  if (!currentGuest()) return;
  owedStore.set((now) => ({ ...now, [slug]: "note" }));
  void flushSaved();
}

/** Undo puts it back where it was in the list, not on top. */
export function restoreSaved(before: string[], slug: string) {
  savedStore.set(before);
  if (!currentGuest()) return;
  owedStore.set((now) => ({ ...now, [slug]: noteStore.get()[slug] ? "note" : "save" }));
  void flushSaved();
}

/** Trips saved before signing in join the ones on the account. */
export async function joinSaved() {
  await Promise.all([savedStore.ready, owedStore.ready, noteStore.ready]);
  await flushSaved();
  if (Object.keys(owedStore.get()).length > 0) return;
  try {
    const mine = savedStore.get();
    const { favourites } = await api<{ favourites: { tripSlug: string; note?: string | null }[] }>("/api/user/favourites", { body: { items: mine.map((tripSlug) => ({ tripSlug, note: noteStore.get()[tripSlug] })) } });
    const theirs = favourites.map((f) => f.tripSlug);
    noteStore.set((now) => ({ ...Object.fromEntries(favourites.flatMap((f) => (f.note ? [[f.tripSlug, f.note]] : []))), ...now }));
    savedStore.set((now) => [...now, ...theirs.filter((s) => !now.includes(s) && owedStore.get()[s] !== "remove")]);
  } catch (e) {
    if (!(e instanceof ApiError)) report(e, { where: "saved.join" });
  }
}

/** The next person on this phone starts with an empty list. */
export function forgetSaved() {
  owedStore.set({});
  savedStore.set([]);
  noteStore.set({});
}

AppState.addEventListener("change", (s) => {
  if (s === "active") void flushSaved();
});
