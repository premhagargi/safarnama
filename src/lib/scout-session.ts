"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ApiError, SESSION_ENDED_EVENT, api } from "./client-api";

export interface Me {
  id: string;
  email: string;
  name: string | null;
  phone?: string | null;
  originCity?: string | null;
  travelStyle?: string | null;
  companyName?: string | null;
  gstin?: string | null;
  role: "MEMBER" | "SCOUT" | "CURATOR" | "ADMIN" | "SUPER_ADMIN";
  scout: {
    id: string;
    cohort: string | null;
    onboardedAt: string | null;
    totalReferrals: number;
    totalConverted: number;
    referralLink: { code: string; clicks: number } | null;
  } | null;
}

const SESSION_STORAGE_KEY = "oxd_cached_session_v1";

// Global singleton cache in memory
let globalMe: Me | null | undefined = undefined;
let isFetching = false;
const listeners = new Set<() => void>();

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => listeners.delete(onStoreChange);
}

function getSnapshot() {
  return globalMe;
}

function getServerSnapshot() {
  return undefined;
}

function notify(user: Me | null | undefined) {
  // The same answer again changes nothing on the page, so nothing is drawn again.
  if (user === globalMe || (user && globalMe && JSON.stringify(user) === JSON.stringify(globalMe))) return;
  globalMe = user;
  if (typeof window !== "undefined") {
    try {
      if (user) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
      } else if (user === null) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore localStorage quota errors
    }
  }
  listeners.forEach((listener) => listener());
}

function getStoredSession(): Me | null | undefined {
  if (globalMe !== undefined) return globalMe;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.id) {
          globalMe = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore corrupt cache
    }
  }
  return undefined;
}

/**
 * Robust session management without SSR/client hydration mismatches.
 * Initial render always matches SSR (`undefined`), then syncs local cache + server session in useEffect.
 */
export function useSession() {
  const me = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    // Prime from the local cache (if any), then revalidate against the server.
    // notify() runs listener callbacks rather than setting state directly, so
    // this stays within the "subscribe + notify" effect pattern.
    if (globalMe === undefined) {
      const cached = getStoredSession();
      if (cached !== undefined) notify(cached);
    }
    void refreshSession();
  }, []);

  const refresh = useCallback(async () => {
    return refreshSession(true);
  }, []);

  return { me, loading: me === undefined, refresh };
}

/**
 * A signed-in call came back "not signed in": the session ran out or was
 * signed out elsewhere. Say so once, then switch the site to signed out, so
 * the header and the account area offer sign-in again. Account screens keep
 * what was typed while the guest signs back in (see AccountShell).
 */
if (typeof window !== "undefined") {
  window.addEventListener(SESSION_ENDED_EVENT, () => {
    if (!globalMe) return;
    toast.info("You've been signed out", {
      id: "session-ended",
      description: "Your sign-in ended. Sign in again to carry on.",
    });
    notify(null);
  });
}

export async function refreshSession(force = false): Promise<Me | null> {
  if (isFetching && !force) return globalMe ?? null;
  isFetching = true;

  try {
    const user = await api<Me>("/api/auth/me");
    notify(user);
    return user;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      notify(null);
    }
    return null;
  } finally {
    isFetching = false;
  }
}

/**
 * Signs out on the server, then here. If the server can't be reached the
 * cookie may still be set, so the site stays signed in and the caller says so,
 * rather than looking signed out while it isn't.
 */
export const logout = async () => {
  try {
    await api("/api/auth/logout", { method: "POST", body: {} });
  } catch (e) {
    // Already signed out on the server: nothing left to undo.
    if (!(e instanceof ApiError && e.status === 401)) throw e;
  }
  notify(null);
};
