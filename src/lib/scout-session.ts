"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "./client-api";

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
const listeners = new Set<(user: Me | null | undefined) => void>();

function notify(user: Me | null | undefined) {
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
  listeners.forEach((listener) => listener(user));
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
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const cached = getStoredSession();
    if (cached !== undefined) {
      setMe(cached);
      setLoading(false);
    }

    const handleUpdate = (updatedUser: Me | null | undefined) => {
      setMe(updatedUser);
      setLoading(false);
    };

    listeners.add(handleUpdate);

    // Initial background revalidation
    refreshSession();

    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  const refresh = useCallback(async () => {
    return refreshSession(true);
  }, []);

  return { me, loading, refresh };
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

export const logout = async () => {
  try {
    await api("/api/auth/logout", { method: "POST", body: {} });
  } finally {
    notify(null);
  }
};
