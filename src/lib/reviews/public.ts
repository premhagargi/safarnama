/**
 * Approved reviews for the public pages. Every read answers "none" when the
 * database is away or not updated yet, so a trip page always builds.
 */
import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { isMissingTable } from "@/lib/idempotency";

export interface PublicReview {
  id: string;
  rating: number;
  body: string;
  name: string;
  /** Departure month, "2026-11", or null. */
  travelled: string | null;
  reply: string | null;
}
export interface RatingSummary {
  average: number;
  count: number;
}
export interface TripReviewData extends RatingSummary {
  /** How many of each, index 0 = one star. */
  stars: [number, number, number, number, number];
  reviews: PublicReview[];
}

export const REVIEWS_PAGE = 6;

/** 4.75 reads 4.8. Rounded once, here, so a card and its trip page always agree. */
const round = (n: number) => Math.round(n * 10) / 10;
const published = (tripSlug: string): Prisma.ReviewWhereInput => ({ tripSlug, status: "APPROVED", publishConsent: true });

async function safely<T>(label: string, fallback: T, fn: (prisma: NonNullable<ReturnType<typeof getPrisma>>) => Promise<T>): Promise<T> {
  const prisma = getPrisma();
  if (!prisma) return fallback;
  try {
    return await fn(prisma);
  } catch (e) {
    if (!isMissingTable(e)) console.error(`[reviews] ${label}`, e);
    return fallback;
  }
}

export function reviewPage(tripSlug: string, page: number): Promise<PublicReview[]> {
  return safely<PublicReview[]>("page", [], async (prisma) => {
    const rows = await prisma.review.findMany({
      where: published(tripSlug),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * REVIEWS_PAGE,
      take: REVIEWS_PAGE,
    });
    return rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      body: r.body,
      name: r.displayName,
      travelled: r.departureStart?.slice(0, 7) ?? null,
      reply: r.reply,
    }));
  });
}

/** Null when the trip has no published reviews. */
export function tripReviews(tripSlug: string): Promise<TripReviewData | null> {
  return safely<TripReviewData | null>("trip", null, async (prisma) => {
    const groups = await prisma.review.groupBy({ by: ["rating"], where: published(tripSlug), _count: { _all: true } });
    const stars: TripReviewData["stars"] = [0, 0, 0, 0, 0];
    for (const g of groups) stars[g.rating - 1] = g._count._all;
    const count = stars.reduce((a, b) => a + b, 0);
    if (!count) return null;
    const average = round(stars.reduce((sum, n, i) => sum + n * (i + 1), 0) / count);
    return { average, count, stars, reviews: await reviewPage(tripSlug, 1) };
  });
}

/** Average and count per trip slug, for the trip cards. */
export function ratingSummaries(): Promise<Record<string, RatingSummary>> {
  return safely<Record<string, RatingSummary>>("summary", {}, async (prisma) => {
    const rows = await prisma.review.groupBy({
      by: ["tripSlug"],
      where: { status: "APPROVED", publishConsent: true },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return Object.fromEntries(rows.map((r) => [r.tripSlug, { average: round(r._avg.rating ?? 0), count: r._count._all }]));
  });
}
