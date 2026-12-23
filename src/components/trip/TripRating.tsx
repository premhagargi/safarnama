"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import type { RatingSummary } from "@/lib/reviews/public";
import { Stars } from "@/components/ui/Stars";

/**
 * A trip's rating on its card. One request covers every card on the page, and
 * nothing shows until the trip has a published review.
 */
export function TripRating({ tripSlug }: { tripSlug: string }) {
  const { data } = useQuery({
    queryKey: ["review-summary"],
    queryFn: () => api<Record<string, RatingSummary>>("/api/reviews/summary"),
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const r = data?.[tripSlug];
  if (!r) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-ink">
      <svg width={14} height={14} viewBox="0 0 24 24" aria-hidden className="fill-crimson">
        <path d="M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.45 6.19 20.5l1.11-6.47L2.6 9.45l6.5-.95Z" />
      </svg>
      <span className="sr-only">Rated</span>
      <span className="tnum">{r.average.toFixed(1)}</span>
      <span className="tnum font-medium text-ink-muted">
        ({r.count}
        <span className="sr-only"> {r.count === 1 ? "review" : "reviews"}</span>)
      </span>
    </span>
  );
}

/** The same line for the top of a trip page, from data the page already has. */
export function TripRatingLink({ average, count, tone = "paper" }: RatingSummary & { tone?: "paper" | "night" }) {
  const night = tone === "night";
  return (
    <a href="#reviews" className={`inline-flex min-h-11 items-center gap-2 justify-self-start text-[0.9375rem] ${night ? "text-ivory" : "text-ink"}`}>
      <Stars rating={average} size={17} className={night ? "text-[#f3b94a]" : "text-crimson"} />
      <span className="tnum font-bold">{average.toFixed(1)}</span>
      <span className={`underline underline-offset-4 ${night ? "text-ivory/90" : "text-ink-muted"}`}>
        {count} {count === 1 ? "review" : "reviews"}
      </span>
    </a>
  );
}
