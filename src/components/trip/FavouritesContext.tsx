"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { toastError } from "@/lib/error-toast";
import { api } from "@/lib/client-api";
import { useSession } from "@/lib/scout-session";

export interface FavouriteItem {
  id: string;
  tripSlug: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

const NONE: FavouriteItem[] = [];
type Change = FavouriteItem[] | ((now: FavouriteItem[]) => FavouriteItem[]);

/**
 * The saved list, kept outside React's context. Every trip on a page has a save button, so a list in the
 * context would redraw all of them on each save. Here only what reads the list, or one trip of it, is told.
 */
function savedList() {
  let now: FavouriteItem[] = NONE;
  const watching = new Set<() => void>();
  return {
    get: () => now,
    set: (change: Change) => {
      const next = typeof change === "function" ? change(now) : change;
      if (next === now || (next.length === 0 && now.length === 0)) return;
      now = next;
      watching.forEach((tell) => tell());
    },
    watch: (tell: () => void) => {
      watching.add(tell);
      return () => void watching.delete(tell);
    },
  };
}
interface FavouritesContextValue {
  list: ReturnType<typeof savedList>;
  loading: boolean;
  /** The signed-in list couldn't be loaded, so an empty list may not mean nothing is saved. */
  loadError: unknown;
  toggleFavourite: (slug: string, title?: string) => Promise<void>;
  /** Resolves false when the note didn't save, so the editor can keep what was typed. */
  updateNote: (slug: string, note: string | null) => Promise<boolean>;
  removeFavourite: (slug: string, title?: string) => Promise<void>;
  refreshFavourites: () => Promise<void>;
}

const LOCAL_KEY = "onex.favourites";

const FavouritesContext = createContext<FavouritesContextValue>({
  list: savedList(),
  loading: false,
  loadError: null,
  toggleFavourite: async () => {},
  updateNote: async () => false,
  removeFavourite: async () => {},
  refreshFavourites: async () => {},
});

function readLocalFavourites(): FavouriteItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.tripSlug === "string")
      .map((x) => ({
        id: String(x.id || `local-${x.tripSlug}`),
        tripSlug: String(x.tripSlug),
        note: typeof x.note === "string" ? x.note : null,
        createdAt: String(x.createdAt || new Date().toISOString()),
        updatedAt: String(x.updatedAt || new Date().toISOString()),
      }));
  } catch {
    return [];
  }
}

function writeLocalFavourites(items: FavouriteItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
  } catch {
    /* ignore storage quota/privacy errors */
  }
}

export function FavouritesProvider({ children }: { children: React.ReactNode }) {
  const { me, loading: sessionLoading } = useSession();
  const userId = me?.id ?? null;
  const signedIn = Boolean(me);
  const [list] = useState(savedList);
  const setFavourites = list.set;
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const syncedUserRef = useRef<string | null>(null);
  /** The latest add and remove, for a toast's Try again pressed after the list has moved on. */
  const latest = useRef<{ toggle: (slug: string, title?: string) => Promise<void>; remove: (slug: string, title?: string) => Promise<void> } | null>(null);

  const loadFromServer = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const localItems = readLocalFavourites();
      if (localItems.length > 0 && syncedUserRef.current !== userId) {
        const res = await api<{ favourites: FavouriteItem[] }>("/api/user/favourites", {
          method: "POST",
          body: {
            items: localItems.map((i) => ({ tripSlug: i.tripSlug, note: i.note })),
          },
        });
        setFavourites(res.favourites ?? []);
        writeLocalFavourites([]);
        syncedUserRef.current = userId;
      } else {
        const res = await api<{ favourites: FavouriteItem[] }>("/api/user/favourites");
        setFavourites(res.favourites ?? []);
        syncedUserRef.current = userId;
      }
    } catch (err) {
      // Keep what's on screen; the Saved page shows the failure with a retry.
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, [userId, setFavourites]);

  useEffect(() => {
    if (sessionLoading) return;
    if (me) {
      void loadFromServer();
    } else {
      syncedUserRef.current = null;
      setFavourites(readLocalFavourites());
    }
  }, [me, sessionLoading, loadFromServer, setFavourites]);

  const removeFavourite = useCallback(
    async (slug: string, title?: string) => {
      const prev = list.get();
      const next = prev.filter((f) => f.tripSlug !== slug);
      setFavourites(next);

      if (!signedIn) {
        writeLocalFavourites(next);
        toast.info("Removed from Saved", { description: title });
        return;
      }

      try {
        await api(`/api/user/favourites/${encodeURIComponent(slug)}`, { method: "DELETE" });
        toast.info("Removed from Saved", { description: title });
      } catch (err) {
        setFavourites(prev);
        toastError(title ? `Couldn't remove ${title} from Saved` : "Couldn't remove it from Saved", err, { retry: () => void latest.current?.remove(slug, title) });
      }
    },
    [list, setFavourites, signedIn]
  );

  const toggleFavourite = useCallback(
    async (slug: string, title?: string) => {
      if (list.get().some((f) => f.tripSlug === slug)) {
        await removeFavourite(slug, title);
        return;
      }

      const now = new Date().toISOString();
      const optimistic: FavouriteItem = {
        id: `tmp-${slug}`,
        tripSlug: slug,
        note: null,
        createdAt: now,
        updatedAt: now,
      };
      const prev = list.get();
      const next = [optimistic, ...prev];
      setFavourites(next);

      if (!signedIn) {
        writeLocalFavourites(next);
        toast.success(title ? `${title} saved` : "Trip saved", {
          description: "It's kept on this device. Sign in to see it on your other devices too.",
        });
        return;
      }

      try {
        const res = await api<{ favourite: FavouriteItem }>("/api/user/favourites", {
          method: "POST",
          body: { tripSlug: slug },
        });
        setFavourites((curr) =>
          curr.map((item) => (item.tripSlug === slug ? res.favourite : item))
        );
        toast.success(title ? `${title} saved` : "Trip saved", { description: "Find it under Account, Saved." });
      } catch (err) {
        setFavourites(prev);
        toastError(title ? `Couldn't save ${title}` : "Couldn't save that trip", err, { retry: () => void latest.current?.toggle(slug, title) });
      }
    },
    [list, setFavourites, signedIn, removeFavourite]
  );

  useEffect(() => {
    latest.current = { toggle: toggleFavourite, remove: removeFavourite };
  }, [toggleFavourite, removeFavourite]);

  const updateNote = useCallback(
    async (slug: string, note: string | null) => {
      const cleaned = note?.trim().slice(0, 200) || null;
      const prev = list.get();
      const next = prev.map((f) =>
        f.tripSlug === slug ? { ...f, note: cleaned, updatedAt: new Date().toISOString() } : f
      );
      setFavourites(next);

      if (!signedIn) {
        writeLocalFavourites(next);
        toast.success(cleaned ? "Note saved" : "Note removed");
        return true;
      }

      try {
        const res = await api<{ favourite: FavouriteItem }>(
          `/api/user/favourites/${encodeURIComponent(slug)}`,
          {
            method: "PATCH",
            body: { note: cleaned },
          }
        );
        setFavourites((curr) =>
          curr.map((item) => (item.tripSlug === slug ? res.favourite : item))
        );
        toast.success(cleaned ? "Note saved" : "Note removed");
        return true;
      } catch (err) {
        setFavourites(prev);
        toastError("Couldn't save your note", err, { fallback: "Your note is still in the box. Try again." });
        return false;
      }
    },
    [list, setFavourites, signedIn]
  );

  const refreshFavourites = useCallback(async () => {
    if (signedIn) {
      await loadFromServer();
    } else {
      setFavourites(readLocalFavourites());
    }
  }, [signedIn, loadFromServer, setFavourites]);

  // The same object while nothing in it changed, because every trip on the page reads it.
  const value = useMemo(
    () => ({ list, loading, loadError, toggleFavourite, updateNote, removeFavourite, refreshFavourites }),
    [list, loading, loadError, toggleFavourite, updateNote, removeFavourite, refreshFavourites]
  );
  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>;
}

const none = () => NONE;

/** The whole saved list, for the pages that show it. */
export function useFavourites() {
  const saved = useContext(FavouritesContext);
  const favourites = useSyncExternalStore(saved.list.watch, saved.list.get, none);
  return { ...saved, favourites };
}

/** One trip's save button: drawn again only when that trip is saved or removed. */
export function useFavourite(slug: string) {
  const { list, toggleFavourite } = useContext(FavouritesContext);
  const saved = useSyncExternalStore(list.watch, () => list.get().some((f) => f.tripSlug === slug), () => false);
  return { saved, toggleFavourite };
}
