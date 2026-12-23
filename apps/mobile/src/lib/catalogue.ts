import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Catalogue } from "@/data/catalogue-types";
import { api } from "./api";
import type { Live } from "./trips";

/** Every trip. Small enough to fetch whole, so any trip opens at once and works with no signal. */
export function useCatalogue() {
  return useQuery({
    queryKey: ["catalogue"],
    queryFn: ({ signal }) => api<Catalogue>("/api/catalogue", { signal }),
    staleTime: 10 * 60_000,
    meta: { keep: true },
  });
}

export function useTrip(slug: string | undefined) {
  const { data } = useCatalogue();
  return data?.trips.find((t) => t.slug === slug);
}

const NONE: Live = {};

/** Seats and prices as they are now. Not kept on the phone: an old seat count is worse than none. */
export function useLive(): Live {
  const { data } = useQuery({
    queryKey: ["live"],
    queryFn: ({ signal }) => api<{ slug: string; priceFrom: number; seatsLeft: number }[]>("/api/packages", { signal }),
    staleTime: 30_000,
  });
  return useMemo(() => (data ? Object.fromEntries(data.map((p) => [p.slug, { priceFrom: p.priceFrom, seatsLeft: p.seatsLeft }])) : NONE), [data]);
}
