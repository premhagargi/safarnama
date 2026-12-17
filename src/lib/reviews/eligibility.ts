/**
 * Who may review: the lead guest of a confirmed or completed booking whose trip
 * has ended. The end date comes from the catalogue; for a departure that has
 * since been removed, from the date in the slug plus the trip's length.
 */
import type { PrismaClient } from "@prisma/client";
import { allTrips } from "@/data/queries";
import { departureDates } from "@/lib/departure-label";
import { indiaDay } from "@/lib/attribution";
import { DEMO_ORDER_PREFIX } from "@/lib/razorpay";
import { SAMPLE_PREFIX } from "@/lib/sample-bookings";

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

export function tripDates(slug: string, durationDays: number): { start: string; end: string } | null {
  const known = departureDates(slug);
  if (known) return known;
  const start = /(\d{4}-\d{2}-\d{2})/.exec(slug.split("--").slice(1).join("--"))?.[1];
  if (!start || Number.isNaN(Date.parse(`${start}T00:00:00Z`))) return null;
  return { start, end: addDays(start, Math.max(0, durationDays - 1)) };
}

export const tripSlugOf = (packageSlug: string) => packageSlug.split("--")[0];

/** The trip's own name, without the date and city that package names carry. */
export function tripNameOf(packageSlug: string, fallback: string): string {
  return allTrips().find((t) => t.slug === tripSlugOf(packageSlug))?.name ?? fallback.split(" · ")[0];
}

export const reviewBookingSelect = {
  id: true,
  bookingNumber: true,
  status: true,
  leadName: true,
  leadEmail: true,
  package: { select: { slug: true, name: true, durationDays: true } },
  payments: { select: { status: true, gatewayOrderId: true } },
} as const;

export type ReviewBooking = {
  id: string;
  bookingNumber: string;
  status: string;
  leadName: string;
  leadEmail: string;
  package: { slug: string; name: string; durationDays: number };
  payments: Array<{ status: string; gatewayOrderId: string | null }>;
};

export function findReviewBooking(prisma: PrismaClient, bookingNumber: string): Promise<ReviewBooking | null> {
  return prisma.booking.findUnique({ where: { bookingNumber }, select: reviewBookingSelect });
}

/** Made by the demo checkout or the sample tool: no one travelled, so it must never reach the public pages. */
export function isDemoBooking(b: Pick<ReviewBooking, "bookingNumber" | "payments">): boolean {
  return b.bookingNumber.startsWith(SAMPLE_PREFIX) || b.payments.some((p) => p.gatewayOrderId?.startsWith(DEMO_ORDER_PREFIX));
}

export type Eligibility = { ok: true; end: string } | { ok: false; code: "NOT_TRAVELLED" | "NOT_ENDED"; message: string };

export function reviewEligibility(b: ReviewBooking, today = indiaDay()): Eligibility {
  if (b.status !== "CONFIRMED" && b.status !== "COMPLETED") {
    return { ok: false, code: "NOT_TRAVELLED", message: "Only guests who travelled with us can review this trip." };
  }
  const dates = tripDates(b.package.slug, b.package.durationDays);
  if (!dates || dates.end >= today) {
    return { ok: false, code: "NOT_ENDED", message: "You can review this trip once it's over." };
  }
  return { ok: true, end: dates.end };
}
