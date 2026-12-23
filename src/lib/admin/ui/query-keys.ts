import type { QueryClient } from "@tanstack/react-query";

/**
 * Keys for admin views that src/lib/admin-query.ts does not cover yet.
 * All sit under ["admin", …] so `invalidateQueries({ queryKey: ["admin"] })` still reaches them.
 */
export const crmKeys = {
  customers: (params: Record<string, string | number | undefined>) => ["admin", "customers", params] as const,
  customer: (id: string) => ["admin", "customer", id] as const,
  bookingDetail: (bookingNumber: string) => ["admin", "booking-detail", bookingNumber] as const,
  ticketDetail: (ticketNumber: string) => ["admin", "ticket-detail", ticketNumber] as const,
  invitations: (status: string) => ["admin", "club-invitations", status] as const,
  paymentHealth: () => ["admin", "payment-health"] as const,
  systemHealth: () => ["admin", "system-health"] as const,
  sampleBookings: () => ["admin", "sample-bookings"] as const,
  sampleDocuments: () => ["admin", "sample-documents"] as const,
  seatRecount: () => ["admin", "seat-recount"] as const,
  testData: () => ["admin", "test-data"] as const,
  newsletters: (params: Record<string, string | number | undefined>) => ["admin", "newsletters", params] as const,
  newsletter: (id: string) => ["admin", "newsletter", id] as const,
  newsletterReport: (id: string, params: Record<string, string | number | undefined>) => ["admin", "newsletter-report", id, params] as const,
  newsletterAudience: () => ["admin", "newsletter-audience"] as const,
  subscribers: (params: Record<string, string | number | undefined>) => ["admin", "subscribers", params] as const,
  itineraries: (params: Record<string, string | number | undefined>) => ["admin", "itineraries", params] as const,
  itinerary: (id: string) => ["admin", "itinerary", id] as const,
  itineraryTrips: () => ["admin", "itinerary-trips"] as const,
  uploads: (purpose: string, page: number) => ["admin", "uploads", purpose, page] as const,
  whatsappMessages: (params: Record<string, string | number | undefined>) => ["admin", "whatsapp", "messages", params] as const,
  campaignLinks: (params: Record<string, string | number | undefined>) => ["admin", "campaign-links", params] as const,
  campaignReport: (params: Record<string, string | number | undefined>) => ["admin", "campaign-report", params] as const,
  reviews: (params: Record<string, string | number | undefined>) => ["admin", "reviews", params] as const,
  bookingReview: (bookingNumber: string) => ["admin", "booking-review", bookingNumber] as const,
  documents: (p: unknown) => ["admin", "documents", p] as const,
  bookingDocuments: (n: string) => ["admin", "booking-documents", n] as const,
  whatsappSetup: () => ["admin", "whatsapp", "setup"] as const,
};

/** Customer views aggregate bookings, tickets and refunds; refresh them after any of those change. */
export async function invalidateCustomerViews(qc: QueryClient): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: ["admin", "customers"] }),
    qc.invalidateQueries({ queryKey: ["admin", "customer"] }),
  ]);
}
