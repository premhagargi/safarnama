"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_ORIGIN, ORIGINS, originName } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { useSession } from "@/lib/scout-session";
import { toast } from "sonner";

/**
 * "Where do you leave from?" — the first question the site asks.
 *
 * Synchronized two-way with the authenticated user's profile (originCity),
 * persisted in localStorage ("onex.origin"), and supports browser geolocation
 * auto-detection (with user permission) to pick the closest ONEX hub.
 */
const KEY = "onex.origin";
const GEO_ASKED_KEY = "onex.geo_asked";
const EVENT_KEY = "oxd-origin-change";

const ORIGIN_COORDS: Record<OriginCity, { lat: number; lng: number }> = {
  delhi: { lat: 28.6139, lng: 77.209 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearestOrigin(lat: number, lng: number): OriginCity {
  let best: OriginCity = DEFAULT_ORIGIN;
  let bestDist = Infinity;
  for (const o of ORIGINS) {
    const c = ORIGIN_COORDS[o.slug];
    const dist = haversineKm(lat, lng, c.lat, c.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = o.slug;
    }
  }
  return best;
}

type Ctx = {
  origin: OriginCity;
  setOrigin: (o: OriginCity) => void;
  detectOrigin: (opts?: { silent?: boolean }) => Promise<OriginCity | null>;
  detecting: boolean;
  ready: boolean;
};

const OriginCtx = createContext<Ctx>({
  origin: DEFAULT_ORIGIN,
  setOrigin: () => {},
  detectOrigin: async () => null,
  detecting: false,
  ready: false,
});

export function OriginProvider({ children }: { children: ReactNode }) {
  const { me } = useSession();
  const [origin, setO] = useState<OriginCity>(DEFAULT_ORIGIN);
  const [ready, setReady] = useState(false);
  const [detecting, setDetecting] = useState(false);

  const setOrigin = useCallback((o: OriginCity) => {
    setO(o);
    try {
      window.localStorage.setItem(KEY, o);
      window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: o }));
    } catch {
      /* ignore */
    }
  }, []);

  const detectOrigin = useCallback(
    (opts?: { silent?: boolean }): Promise<OriginCity | null> => {
      if (typeof window === "undefined" || !("geolocation" in navigator)) {
        if (!opts?.silent) {
          toast.info("Location unavailable", { description: "Please pick your departure city from the list." });
        }
        return Promise.resolve(null);
      }

      try {
        window.localStorage.setItem(GEO_ASKED_KEY, "1");
      } catch {
        /* ignore */
      }

      setDetecting(true);
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const closest = nearestOrigin(pos.coords.latitude, pos.coords.longitude);
            setOrigin(closest);
            setDetecting(false);
            if (!opts?.silent) {
              toast.success(`Location set to ${originName(closest)}`, {
                description: "Detected nearest ONEX departure hub.",
              });
            }
            resolve(closest);
          },
          () => {
            setDetecting(false);
            if (!opts?.silent) {
              toast.info("Location permission not granted", {
                description: "Select your departure city manually anytime.",
              });
            }
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
        );
      });
    },
    [setOrigin]
  );

  // 1. Initial hydration: localStorage preference, user profile, or geolocation prompt
  useEffect(() => {
    let hasSaved = false;
    let geoAsked = false;
    try {
      const saved = window.localStorage.getItem(KEY) as OriginCity | null;
      if (saved && ORIGINS.some((o) => o.slug === saved)) {
        setO(saved);
        hasSaved = true;
      } else if (me?.originCity && ORIGINS.some((o) => o.slug === me.originCity)) {
        setO(me.originCity as OriginCity);
        hasSaved = true;
      }
      geoAsked = window.localStorage.getItem(GEO_ASKED_KEY) === "1";
    } catch {
      /* storage unavailable — keep default */
    }
    setReady(true);

    // Ask browser permission once on first visit when no departure hub is saved yet
    if (!hasSaved && !geoAsked && typeof navigator !== "undefined" && "geolocation" in navigator) {
      void detectOrigin({ silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  return (
    <OriginCtx.Provider value={{ origin, setOrigin, detectOrigin, detecting, ready }}>
      {children}
    </OriginCtx.Provider>
  );
}

export const useOrigin = () => useContext(OriginCtx);
