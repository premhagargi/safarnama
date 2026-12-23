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
import { savedStore, withSaved, withoutSaved } from "./saved";
import { currentGuest } from "./session";
import { createStore } from "./store";

type Owed = Record<string, "save" | "remove">;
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
        if (act === "save") await api("/api/user/favourites", { body: { tripSlug: slug } });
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
  owedStore.set((now) => ({ ...now, [slug]: on ? "save" : "remove" }));
  void flushSaved();
}

/** Undo puts it back where it was in the list, not on top. */
export function restoreSaved(before: string[], slug: string) {
  savedStore.set(before);
  if (!currentGuest()) return;
  owedStore.set((now) => ({ ...now, [slug]: "save" }));
  void flushSaved();
}

/** Trips saved before signing in join the ones on the account. */
export async function joinSaved() {
  await Promise.all([savedStore.ready, owedStore.ready]);
  await flushSaved();
  if (Object.keys(owedStore.get()).length > 0) return;
  try {
    const mine = savedStore.get();
    const { favourites } = await api<{ favourites: { tripSlug: string }[] }>("/api/user/favourites", { body: { items: mine.map((tripSlug) => ({ tripSlug })) } });
    const theirs = favourites.map((f) => f.tripSlug);
    savedStore.set((now) => [...now, ...theirs.filter((s) => !now.includes(s) && owedStore.get()[s] !== "remove")]);
  } catch (e) {
    if (!(e instanceof ApiError)) report(e, { where: "saved.join" });
  }
}

/** The next person on this phone starts with an empty list. */
export function forgetSaved() {
  owedStore.set({});
  savedStore.set([]);
}

AppState.addEventListener("change", (s) => {
  if (s === "active") void flushSaved();
});
