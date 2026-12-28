/** What guests who travelled said. Nothing shows until a trip has a published review. */
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "./api";

export interface Review {
  id: string;
  rating: number;
  body: string;
  name: string;
  /** Departure month, "2026-11", or null. */
  travelled: string | null;
  reply: string | null;
}
export type Ratings = Record<string, { average: number; count: number }>;

export function useRatings() {
  return useQuery({ queryKey: ["ratings"], queryFn: ({ signal }) => api<Ratings>("/api/reviews/summary", { signal }), staleTime: 5 * 60_000, retry: 1, meta: { keep: true } });
}

export const useRating = (slug: string) => useRatings().data?.[slug];

/** The site sends six at a time. */
export const REVIEWS_PAGE = 6;

export function useReviews(slug: string, on: boolean) {
  return useInfiniteQuery({
    queryKey: ["reviews", slug],
    enabled: on,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => api<{ reviews: Review[] }>(`/api/reviews?trip=${encodeURIComponent(slug)}&page=${pageParam}`, { signal }).then((r) => r.reviews),
    getNextPageParam: (last, _all, page) => (last.length < REVIEWS_PAGE ? undefined : page + 1),
    staleTime: 5 * 60_000,
  });
}

/** Pages can shift while someone reads, so the same review never shows twice. */
export function flat(pages: Review[][]): Review[] {
  return [...new Map(pages.flat().map((r) => [r.id, r])).values()];
}
