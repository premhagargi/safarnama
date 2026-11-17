"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_ORIGIN, ORIGINS } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { useSession } from "@/lib/scout-session";

/**
 * "Where do you leave from?" — the first question the site asks (plan §3).
 *
 * Synchronized two-way with the authenticated user's profile (originCity)
 * and persisted in localStorage ("onex.origin") with cross-tab/event sync.
 */
const KEY = "onex.origin";
const EVENT_KEY = "oxd-origin-change";

type Ctx = { origin: OriginCity; setOrigin: (o: OriginCity) => void; ready: boolean };
const OriginCtx = createContext<Ctx>({ origin: DEFAULT_ORIGIN, setOrigin: () => {}, ready: false });

export function OriginProvider({ children }: { children: ReactNode }) {
  const { me } = useSession();
  const [origin, setO] = useState<OriginCity>(DEFAULT_ORIGIN);
  const [ready, setReady] = useState(false);

  // 1. Initial hydration: localStorage preference or fallback
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY) as OriginCity | null;
      if (saved && ORIGINS.some((o) => o.slug === saved)) {
        setO(saved);
      } else if (me?.originCity && ORIGINS.some((o) => o.slug === me.originCity)) {
        setO(me.originCity as OriginCity);
      }
    } catch {
      /* storage unavailable — keep default */
    }
    setReady(true);
  }, []);

  // 2. Profile Sync: When logged-in user profile loads or changes, sync if not explicitly overridden
  useEffect(() => {
    if (me?.originCity && ORIGINS.some((o) => o.slug === me.originCity)) {
      const userCity = me.originCity as OriginCity;
      setO((prev) => {
        const saved = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
        if (!saved || saved === DEFAULT_ORIGIN || saved === userCity) {
          try {
            window.localStorage.setItem(KEY, userCity);
          } catch {}
          return userCity;
        }
        return prev;
      });
    }
  }, [me?.originCity]);

  // 3. Multi-surface event synchronization (header, profile, cross-tab)
  useEffect(() => {
    const handleCustom = (e: Event) => {
      const city = (e as CustomEvent<OriginCity>).detail;
      if (city && ORIGINS.some((o) => o.slug === city)) {
        setO(city);
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue && ORIGINS.some((o) => o.slug === e.newValue)) {
        setO(e.newValue as OriginCity);
      }
    };
    window.addEventListener(EVENT_KEY, handleCustom);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(EVENT_KEY, handleCustom);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const setOrigin = useCallback((o: OriginCity) => {
    setO(o);
    try {
      window.localStorage.setItem(KEY, o);
      window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: o }));
    } catch {
      /* ignore */
    }
  }, []);

  return <OriginCtx.Provider value={{ origin, setOrigin, ready }}>{children}</OriginCtx.Provider>;
}

export const useOrigin = () => useContext(OriginCtx);
