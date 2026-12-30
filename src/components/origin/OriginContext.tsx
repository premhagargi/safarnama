"use client";

import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { DEFAULT_ORIGIN, ORIGINS, originName } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { useSession } from "@/lib/scout-session";
import { toast } from "sonner";

/**
 * "Where do you leave from?" — the first question the site asks.
 *
 * Synchronized two-way with the authenticated user's profile (originCity),
 * persisted in localStorage ("onex.origin"), and supports browser geolocation
 * auto-detection (with user permission) to pick the closest One X Destiny hub.
 */
const KEY = "onex.origin";
const MANUAL_KEY = "onex.origin.manual";
const GEO_ASKED_KEY = "onex.geo_asked";
const SESSION_CONFIRMED_KEY = "onex.geo_session_confirmed";
/** Set once the Home page has run its automatic location check, so it runs once per visit, not on every return to Home. */
const SESSION_AUTO_CHECKED_KEY = "onex.origin.autoChecked";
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
  detectOrigin: (opts?: { silent?: boolean; showSuccess?: boolean }) => Promise<OriginCity | null>;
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
  const pathname = usePathname() || "/";
  const { me } = useSession();
  const [origin, setO] = useState<OriginCity>(DEFAULT_ORIGIN);
  const [ready, setReady] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const manualRef = useRef(false);

  const applyOrigin = useCallback((o: OriginCity, manual: boolean) => {
    manualRef.current = manual;
    setO(o);
    try {
      window.localStorage.setItem(KEY, o);
      if (manual) {
        window.localStorage.setItem(MANUAL_KEY, "1");
      } else {
        window.localStorage.removeItem(MANUAL_KEY);
      }
      window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: o }));
    } catch {
      /* ignore */
    }
  }, []);

  const setOrigin = useCallback(
    (o: OriginCity) => {
      applyOrigin(o, true);
    },
    [applyOrigin]
  );

  const detectOrigin = useCallback(
    (opts?: { silent?: boolean; showSuccess?: boolean }): Promise<OriginCity | null> => {
      if (typeof window === "undefined" || !("geolocation" in navigator)) {
        if (!opts?.silent) {
          toast.info("Location unavailable", { description: "Please pick your departure city from the list." });
        }
        return Promise.resolve(null);
      }

      if (!opts?.silent) {
        manualRef.current = false;
        try {
          window.localStorage.removeItem(MANUAL_KEY);
        } catch {
          /* ignore */
        }
      }

      setDetecting(true);
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const closest = nearestOrigin(pos.coords.latitude, pos.coords.longitude);
            applyOrigin(closest, false);
            const shouldToast = opts?.showSuccess ?? !opts?.silent;
            try {
              window.localStorage.setItem(GEO_ASKED_KEY, "1");
              if (shouldToast) {
                window.sessionStorage.setItem(SESSION_CONFIRMED_KEY, "1");
              }
            } catch {
              /* ignore */
            }
            setDetecting(false);
            if (shouldToast) {
              toast.success(`Location set to ${originName(closest)}`, {
                description: "Detected nearest One X Destiny departure hub.",
              });
            }
            resolve(closest);
          },
          () => {
            try {
              window.localStorage.setItem(GEO_ASKED_KEY, "1");
            } catch {
              /* ignore */
            }
            setDetecting(false);
            if (!opts?.silent) {
              toast.info("Location permission not granted", {
                description: "Select your departure city manually anytime.",
              });
            }
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 }
        );
      });
    },
    [applyOrigin]
  );

  // 1. Initial localStorage hydration once. Not urgent: every part of the page reads this, and an urgent change
  // would make React wake all of them in one go, with a tap waiting behind it.
  useEffect(() => {
    let kept: OriginCity | null = null;
    try {
      const saved = window.localStorage.getItem(KEY) as OriginCity | null;
      const hasManual = window.localStorage.getItem(MANUAL_KEY) === "1";
      manualRef.current = hasManual;

      if (saved && ORIGINS.some((o) => o.slug === saved)) {
        kept = saved;
      } else if (me?.originCity && ORIGINS.some((o) => o.slug === me.originCity)) {
        kept = me.originCity as OriginCity;
      }
    } catch {
      /* storage unavailable — keep default */
    }
    startTransition(() => {
      if (kept) setO(kept);
      setReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Automatic geolocation check & permission prompt on Home page mount
  useEffect(() => {
    if (pathname !== "/") return;
    if (typeof window === "undefined" || !("geolocation" in navigator)) return;

    let hasManual = false;
    let hasSaved = false;
    let geoAsked = false;
    let confirmedThisSession = false;
    try {
      const saved = window.localStorage.getItem(KEY) as OriginCity | null;
      hasSaved = !!(saved && ORIGINS.some((o) => o.slug === saved));
      hasManual = window.localStorage.getItem(MANUAL_KEY) === "1";
      manualRef.current = hasManual;
      geoAsked = window.localStorage.getItem(GEO_ASKED_KEY) === "1";
      confirmedThisSession = window.sessionStorage.getItem(SESSION_CONFIRMED_KEY) === "1";
      if (window.sessionStorage.getItem(SESSION_AUTO_CHECKED_KEY) === "1") return;
    } catch {
      /* ignore */
    }

    if (hasManual) return;
    try {
      window.sessionStorage.setItem(SESSION_AUTO_CHECKED_KEY, "1");
    } catch {
      /* ignore */
    }

    let cancelled = false;
    let permStatus: PermissionStatus | null = null;
    const onPermChange = () => {
      if (cancelled || manualRef.current) return;
      if (permStatus?.state === "granted") {
        void detectOrigin({ silent: true, showSuccess: true });
      }
    };

    if ("permissions" in navigator && typeof navigator.permissions.query === "function") {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((status) => {
          if (cancelled) return;
          permStatus = status;
          status.addEventListener("change", onPermChange);
          if (status.state === "granted") {
            void detectOrigin({ silent: true, showSuccess: !confirmedThisSession });
          } else if (status.state === "prompt" && !geoAsked) {
            void detectOrigin({ silent: true, showSuccess: true });
          } else if (status.state === "denied") {
            try {
              window.localStorage.setItem(GEO_ASKED_KEY, "1");
            } catch {
              /* ignore */
            }
          }
        })
        .catch(() => {
          if (!cancelled && !hasSaved && !geoAsked) {
            void detectOrigin({ silent: true, showSuccess: true });
          }
        });
    } else if (!hasSaved && !geoAsked) {
      void detectOrigin({ silent: true, showSuccess: true });
    }

    return () => {
      cancelled = true;
      permStatus?.removeEventListener("change", onPermChange);
    };
  }, [pathname, detectOrigin]);

  // 2. Profile Sync: When logged-in user profile loads or changes, sync only if non-default or not manually chosen
  useEffect(() => {
    if (me?.originCity && ORIGINS.some((o) => o.slug === me.originCity)) {
      const userCity = me.originCity as OriginCity;
      startTransition(() => setO((prev) => {
        if (manualRef.current) return prev;
        // Runs while rendering: storage that throws (blocked cookies, some in-app browsers) must not take the page down.
        let saved: string | null = null;
        try {
          saved = window.localStorage.getItem(KEY);
        } catch {
          /* storage blocked */
        }
        if (!saved && userCity !== DEFAULT_ORIGIN) {
          return userCity;
        }
        return prev;
      }));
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

  // Kept the same while nothing in it changed: every trip on the page reads it, and a new one would draw
  // them all again at once, while the page is still starting up.
  const value = useMemo(() => ({ origin, setOrigin, detectOrigin, detecting, ready }), [origin, setOrigin, detectOrigin, detecting, ready]);
  return <OriginCtx.Provider value={value}>{children}</OriginCtx.Provider>;
}

export const useOrigin = () => useContext(OriginCtx);
