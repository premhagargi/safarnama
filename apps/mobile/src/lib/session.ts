/** Who is signed in on this phone. Tokens stay in the phone's locked storage; the rest of the app only sees the guest. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, ApiError, connectSession } from "./api";
import { queryClient } from "./query";
import { report } from "./report";
import { createStore } from "./store";
import { vault } from "./vault";

export interface Guest {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
}

export interface Tokens {
  accessToken: string;
  accessExpiresAt: string;
  refreshToken: string | null;
}

/** `undefined` while the phone's storage is being read, then the guest, or null when signed out. */
const guestStore = createStore<Guest | null | undefined>(undefined);
const KEY = "oxd.session";
const LEAVING = "oxd.leaving";
const SETTLED = "oxd.installed";
let tokens: Tokens | null = null;

export const useGuest = () => guestStore.useValue();
export const currentGuest = () => guestStore.get();

/** True when the site ended the session by itself, until the app has asked them to sign in again. Never after Sign out. */
const endedStore = createStore(false);
export const useSessionEnded = () => endedStore.useValue();
export const sessionEndedSeen = () => endedStore.set(false);

async function keep(guest: Guest, next: Tokens) {
  tokens = next;
  endedStore.set(false);
  guestStore.set(guest);
  await vault.write(KEY, JSON.stringify({ guest, tokens: next })).catch((e) => report(e, { where: "session.keep" }));
}

async function forget() {
  tokens = null;
  guestStore.set(null);
  // Nothing of one guest's may be left for the next one on this phone.
  queryClient.removeQueries({ queryKey: ["mine"] });
  await vault.clear(KEY).catch((e) => report(e, { where: "session.forget" }));
}

export const signedIn = (guest: Guest, next: Tokens) => keep(guest, next);

/** Their name or number changed in Account. */
export async function updateGuest(change: Partial<Guest>) {
  const guest = guestStore.get();
  if (guest && tokens) await keep({ ...guest, ...change }, tokens);
}

/** Signs out here at once, and tells the site as soon as it can be reached. */
export async function signOut() {
  const refreshToken = tokens?.refreshToken;
  await forget();
  if (!refreshToken) return;
  // Kept until the site has heard, or this phone would go on getting the last guest's notifications.
  await vault.write(LEAVING, refreshToken).catch((e) => report(e, { where: "session.leaving" }));
  await finishLeaving();
}

/** Signed out with no signal: the site hears about it the next time the app opens. */
export async function finishLeaving() {
  try {
    const refreshToken = await vault.read(LEAVING);
    if (!refreshToken) return;
    await api("/api/auth/app/signout", { body: { refreshToken }, anonymous: true });
    await vault.clear(LEAVING);
  } catch (e) {
    report(e, { where: "session.signOut" });
  }
}

/** What the site knows this phone's session by. For telling it where to send notifications. */
export async function phoneKey(): Promise<string | null> {
  await ready;
  return tokens?.refreshToken ?? null;
}

const ready = (async () => {
  try {
    // An iPhone keeps locked storage after the app is deleted. A fresh install starts signed out.
    if ((await AsyncStorage.getItem(SETTLED)) === null) {
      await vault.clear(KEY);
      await AsyncStorage.setItem(SETTLED, "1");
    }
    const raw = await vault.read(KEY);
    const kept = raw ? (JSON.parse(raw) as { guest: Guest; tokens: Tokens }) : null;
    if (guestStore.get() !== undefined) return;
    tokens = kept?.tokens ?? null;
    guestStore.set(kept?.guest ?? null);
  } catch (e) {
    report(e, { where: "session.read" });
    if (guestStore.get() === undefined) guestStore.set(null);
  }
})();

/** Signed out by the site, not by them: the app says so once and offers to sign in again. */
async function ended() {
  await forget();
  endedStore.set(true);
}

let renewing: Promise<string | null> | null = null;

/** Every call that finds the token old waits for the same new one. */
function renew(): Promise<string | null> {
  renewing ??= (async () => {
    const guest = guestStore.get();
    const refreshToken = tokens?.refreshToken;
    if (!guest || !refreshToken) {
      if (guest) await ended();
      return null;
    }
    try {
      const next = await api<Tokens>("/api/auth/app/refresh", { body: { refreshToken }, anonymous: true });
      await keep(guest, next);
      return next.accessToken;
    } catch (e) {
      // Only a clear "sign in again" ends the session. No signal, or trouble on our side, leaves it be.
      if (!(e instanceof ApiError) || e.status !== 401) throw e;
      await ended();
      return null;
    }
  })().finally(() => {
    renewing = null;
  });
  return renewing;
}

connectSession({
  token: async () => {
    await ready;
    if (!tokens) return null;
    const left = Date.parse(tokens.accessExpiresAt) - Date.now();
    return left > 30_000 ? tokens.accessToken : renew();
  },
  renew,
});
