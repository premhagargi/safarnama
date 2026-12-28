import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { NAV_ITEMS } from "@/components/admin/shell/nav";

/** What the app knows, shared by every screen. Pages inside the app keep it up to date. */
export type Session =
  | { state: "unknown" }
  | { state: "out" }
  | { state: "in"; email: string; name: string | null; role: string };

type State = {
  session: Session;
  counts: Record<string, number>;
  theme: "light" | "dark";
  /** A sheet or dialog is open inside the page: the bottom bar steps aside. */
  overlay: boolean;
  /** Bumped after a sign-in or sign-out so every page loads again under the new session. */
  generation: number;
  bar: string[];
  barLoaded: boolean;
  /** Set when someone picks light or dark in App settings; every open page is told. */
  themeRequest: { theme: "light" | "dark"; at: number } | null;
};

export const BAR_SLOTS = 4;
export const DEFAULT_BAR = ["/admin/dashboard", "/admin/bookings", "/admin/customers", "/admin/tickets"];
const BAR_KEY = "oxd-admin-bar";

let state: State = {
  session: { state: "unknown" },
  counts: {},
  theme: "light",
  overlay: false,
  generation: 0,
  bar: DEFAULT_BAR,
  barLoaded: false,
  themeRequest: null,
};
const listeners = new Set<() => void>();

export function getState(): State {
  return state;
}

export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state), () => pick(state));
}

const known = new Set(NAV_ITEMS.map((i) => i.href));

function cleanBar(list: unknown): string[] | null {
  if (!Array.isArray(list)) return null;
  const clean = [...new Set(list.filter((h): h is string => typeof h === "string" && known.has(h)))].slice(0, BAR_SLOTS);
  return clean.length > 0 ? clean : null;
}

export async function loadBar() {
  try {
    const raw = await AsyncStorage.getItem(BAR_KEY);
    setState({ bar: (raw && cleanBar(JSON.parse(raw))) || DEFAULT_BAR, barLoaded: true });
  } catch {
    setState({ barLoaded: true });
  }
}

/** Returns false when the phone refused to save; the bar still changes for now. */
export async function saveBar(next: string[]): Promise<boolean> {
  const bar = cleanBar(next) ?? DEFAULT_BAR;
  setState({ bar });
  try {
    await AsyncStorage.setItem(BAR_KEY, JSON.stringify(bar));
    return true;
  } catch {
    return false;
  }
}

/** Light or dark from App settings: saved by every open page, which also tells the native frame. */
export function requestTheme(theme: "light" | "dark") {
  setState({ theme, themeRequest: { theme, at: Date.now() } });
}
