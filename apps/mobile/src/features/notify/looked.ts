/** Trips they save or start to book, told to the site only for guests who agreed to hear about them. */
import { router } from "expo-router";
import { api } from "~/lib/api";
import { cityStore, DEFAULT_CITY } from "~/lib/prefs";
import { report } from "~/lib/report";
import { currentGuest } from "~/lib/session";
import { createStore } from "~/lib/store";
import { toast } from "~/ui/toast";
import { withGuest } from "../signin/ask";
import { choicesNow } from "./choices";

const DAY = 86_400_000;
/** We offer it twice at most, a month apart. After that it's only in Account. */
const TIMES = 2;
const APART = 30 * DAY;
const offeredStore = createStore<number[]>([], { key: "oxd.looked.offered", read: (raw) => (Array.isArray(raw) ? raw.filter((n): n is number => typeof n === "number") : null) });

export const lookedAt = (trips: string[], leftCheckout?: string) =>
  api("/api/user/looked", { method: "PUT", body: { trips, city: cityStore.get() ?? DEFAULT_CITY, ...(leftCheckout ? { leftCheckout } : {}) } }).catch((e) => report(e, { where: "looked.tell" }));

function offer(text: string, slug: string, leftCheckout?: string) {
  const before = offeredStore.get();
  if (before.length >= TIMES || Date.now() - (before.at(-1) ?? 0) < APART) return;
  offeredStore.set([...before, Date.now()]);
  toast(text, { label: "Tell me", run: () => withGuest("account", () => router.push({ pathname: "/trip-news", params: { slug, ...(leftCheckout ? { dep: leftCheckout } : {}) } })) });
}

const told = () => Boolean(currentGuest()) && choicesNow().looked;

export function savedTrip(slug: string, place: string) {
  if (told()) void lookedAt([slug]);
  else offer(`Saved. Want to know if ${place} gets cheaper?`, slug);
}

export function unsavedTrip(slug: string) {
  if (told()) void api("/api/user/looked", { method: "DELETE", body: { trip: slug } }).catch((e) => report(e, { where: "looked.forget" }));
}

export function leftCheckout(slug: string, place: string, departure: string) {
  if (told()) void lookedAt([slug], departure);
  else offer(`Not today? We can tell you if ${place} fills up.`, slug, departure);
}

export const forgetOffers = () => offeredStore.set([]);
