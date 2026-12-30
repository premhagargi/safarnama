/** A small value the whole app can read, kept on the phone between launches. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { report } from "./report";

export interface Store<T> {
  get: () => T;
  set: (next: T | ((now: T) => T)) => void;
  /** The value, live. Named like a hook so React Compiler doesn't remember an old answer. */
  useValue: () => T;
  /** One answer taken from the value. Only a change of that answer draws the screen again. */
  usePart: <P extends string | number | boolean | null>(pick: (value: T) => P) => P;
  /** Resolves once the kept value has been read. */
  ready: Promise<void>;
}

export function createStore<T>(initial: T, kept?: { key: string; read: (raw: unknown) => T | null }): Store<T> {
  let value = initial;
  let touched = false;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((l) => l());

  const ready = kept
    ? AsyncStorage.getItem(kept.key)
        .then((raw) => {
          const saved = raw === null ? null : kept.read(JSON.parse(raw));
          // A choice made before the read finished is newer than what was kept.
          if (saved === null || touched) return;
          value = saved;
          tell();
        })
        .catch((e) => report(e, { where: "store.read", key: kept.key }))
    : Promise.resolve();

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const get = () => value;
  return {
    get,
    ready,
    set(next) {
      const to = typeof next === "function" ? (next as (now: T) => T)(value) : next;
      if (Object.is(to, value)) return;
      value = to;
      touched = true;
      tell();
      if (kept) AsyncStorage.setItem(kept.key, JSON.stringify(to)).catch((e) => report(e, { where: "store.write", key: kept.key }));
    },
    useValue: () => useSyncExternalStore(subscribe, get, get),
    usePart: (pick) => useSyncExternalStore(subscribe, () => pick(value), () => pick(value)),
  };
}
