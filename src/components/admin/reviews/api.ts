import { api } from "@/lib/client-api";

export type ReviewRow = {
  id: string;
  bookingNumber: string;
  guest: string;
  tripSlug: string;
  tripName: string;
  departureStart: string | null;
  rating: number;
  body: string;
  displayName: string;
  publishConsent: boolean;
  demo: boolean;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectReason: string | null;
  reply: string | null;
  createdAt: string;
  updatedAt: string;
};
export type ReviewList = {
  reviews: ReviewRow[];
  counts: Record<ReviewRow["status"], number>;
  /** Index 0 = one star. */
  rejectedByStar: number[];
  published: { average: number | null; count: number };
  trips: Array<{ slug: string; name: string }>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
export type BookingReview = {
  review: { id: string; rating: number; status: ReviewRow["status"] } | null;
  canReview: boolean;
  blocked: "NOT_TRAVELLED" | "NOT_ENDED" | null;
  demo: boolean;
  optedOut: boolean;
  emailReady: boolean;
  lastSentAt: string | null;
  lastFailed: boolean;
  url: string | null;
};
export type Decision = { action: "approve" } | { action: "reject"; reason: string } | { action: "reply"; reply: string };

const bookingPath = (n: string) => `/api/admin/bookings/${encodeURIComponent(n)}/review`;

export const reviewApi = {
  list: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") sp.set(k, String(v));
    return api<ReviewList>(`/api/admin/reviews?${sp}`);
  },
  decide: (r: ReviewRow, decision: Decision) =>
    api<{ id: string }>(`/api/admin/reviews/${encodeURIComponent(r.id)}`, { method: "PATCH", body: { ...decision, seen: r.updatedAt } }),
  booking: (n: string) => api<BookingReview>(bookingPath(n)),
  bookingAction: (n: string, action: "send" | "optout" | "optin", key?: string) =>
    api<unknown>(bookingPath(n), { body: { action }, idempotencyKey: key, timeoutMs: 25_000 }),
};
