"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { nextDeparture } from "@/data/queries";
import type { OriginCity, Trip } from "@/data/types";

export interface LivePackageSummary {
  slug: string;
  seatsLeft: number;
  soldOut: boolean;
  pricePerPerson?: number;
}

/** Resolves total live seats remaining for a trip's next bookable departure (falling back to static data). */
export function liveSeatsForTrip(
  trip: Trip,
  liveBySlug: Record<string, LivePackageSummary> | null,
  origin?: OriginCity
): number {
  const next = nextDeparture(trip, origin);
  if (!next) return 0;
  const origins = origin
    ? next.departure.origins.filter((o) => o.city === origin)
    : next.departure.origins.filter((o) => o.status === "open" || o.status === "confirmed");

  const perCity = origins.map((o) => {
    const key = `${trip.slug}--${next.departure.id}--${o.city}`;
    return liveBySlug && key in liveBySlug ? liveBySlug[key].seatsLeft : o.seatsAvailable;
  });
  // A tour departure's cities travel as one group, so their seats are one pool, not a sum.
  if (trip.type === "tour") {
    const cap = Math.max(0, ...next.departure.origins.map((o) => o.seatsTotal));
    return Math.min(cap, Math.max(0, ...perCity));
  }
  return perCity.reduce((sum, n) => sum + n, 0);
}

/**
 * Fetches live departure availability from `/api/packages/` with timeout,
 * minimum shimmer visibility (`minShimmerMs`), and retry support.
 */
export function useLivePackages(minShimmerMs = 450) {
  const [liveBySlug, setLiveBySlug] = useState<Record<string, LivePackageSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | null = null;

    // loading/error are already correct here: true/null on mount (initial
    // state), and retry() sets them before bumping `attempt`.

    api<LivePackageSummary[]>("/api/packages", {
      signal: ctrl.signal,
      timeoutMs: 10000,
    })
      .then((list) => {
        if (ctrl.signal.aborted) return;
        const map: Record<string, LivePackageSummary> = {};
        if (Array.isArray(list)) {
          list.forEach((p) => {
            if (p && typeof p.slug === "string") {
              map[p.slug] = {
                ...p,
                seatsLeft: Math.max(0, Number(p.seatsLeft) || 0),
              };
            }
          });
        }
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, minShimmerMs - elapsed);
        timer = setTimeout(() => {
          if (ctrl.signal.aborted) return;
          setLiveBySlug(map);
          setLoading(false);
        }, remaining);
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        if (err instanceof ApiError && err.code === "ABORTED") return;
        const msg =
          err instanceof ApiError
            ? err.message
            : "Live seat availability could not be refreshed right now.";
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, minShimmerMs - elapsed);
        timer = setTimeout(() => {
          if (ctrl.signal.aborted) return;
          setError(msg);
          setLoading(false);
        }, remaining);
      });

    return () => {
      ctrl.abort();
      if (timer) clearTimeout(timer);
    };
  }, [attempt, minShimmerMs]);

  return { liveBySlug, loading, error, retry };
}
