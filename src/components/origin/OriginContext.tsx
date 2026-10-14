"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_ORIGIN, ORIGINS } from "@/data/origins";
import type { OriginCity } from "@/data/types";

/**
 * "Where do you leave from?" — the first question the site asks (plan §3).
 *
 * Static build: defaults to Bengaluru and remembers the visitor's choice in
 * localStorage (a per-viewer convenience, wrapped in try/catch).
 * BACKEND TODO: default from Cloudflare's request geolocation header.
 */
const KEY = "onex.origin";

type Ctx = { origin: OriginCity; setOrigin: (o: OriginCity) => void; ready: boolean };
const OriginCtx = createContext<Ctx>({ origin: DEFAULT_ORIGIN, setOrigin: () => {}, ready: false });

export function OriginProvider({ children }: { children: ReactNode }) {
  const [origin, setO] = useState<OriginCity>(DEFAULT_ORIGIN);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY) as OriginCity | null;
      if (saved && ORIGINS.some((o) => o.slug === saved)) setO(saved);
    } catch {
      /* storage unavailable — keep default */
    }
    setReady(true);
  }, []);

  const setOrigin = useCallback((o: OriginCity) => {
    setO(o);
    try {
      window.localStorage.setItem(KEY, o);
    } catch {
      /* ignore */
    }
  }, []);

  return <OriginCtx.Provider value={{ origin, setOrigin, ready }}>{children}</OriginCtx.Provider>;
}

export const useOrigin = () => useContext(OriginCtx);
