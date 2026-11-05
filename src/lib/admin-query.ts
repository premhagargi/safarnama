import { QueryClient } from "@tanstack/react-query";

/**
 * Enterprise query key hierarchy for ONE-X-DESTINY Operations.
 * Scoped invalidation ensures sub-second updates across related boards.
 */
export const adminQueryKeys = {
  all: ["admin"] as const,
  overview: () => [...adminQueryKeys.all, "overview"] as const,
  bookings: (params?: Record<string, any>) => [...adminQueryKeys.all, "bookings", params ?? {}] as const,
  inquiries: (params?: Record<string, any>) => [...adminQueryKeys.all, "inquiries", params ?? {}] as const,
  submissions: (params?: Record<string, any>) => [...adminQueryKeys.all, "submissions", params ?? {}] as const,
  refunds: (params?: Record<string, any>) => [...adminQueryKeys.all, "refunds", params ?? {}] as const,
  tickets: (params?: Record<string, any>) => [...adminQueryKeys.all, "tickets", params ?? {}] as const,
  scouts: (params?: Record<string, any>) => [...adminQueryKeys.all, "scouts", params ?? {}] as const,
};

/**
 * Top-of-the-line invalidation dispatchers:
 * Guarantees cross-cutting consistency across financial ledgers, pipeline, and tickets.
 */
export async function invalidateBookingDomain(qc: QueryClient) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: ["admin", "bookings"] }),
    qc.invalidateQueries({ queryKey: ["admin", "overview"] }),
    qc.invalidateQueries({ queryKey: ["admin", "refunds"] }),
  ]);
}

export async function invalidateInquiryDomain(qc: QueryClient) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: ["admin", "inquiries"] }),
    qc.invalidateQueries({ queryKey: ["admin", "overview"] }),
  ]);
}

export async function invalidateRefundDomain(qc: QueryClient) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: ["admin", "refunds"] }),
    qc.invalidateQueries({ queryKey: ["admin", "bookings"] }),
    qc.invalidateQueries({ queryKey: ["admin", "overview"] }),
  ]);
}

export async function invalidateTicketDomain(qc: QueryClient) {
  await qc.invalidateQueries({ queryKey: ["admin", "tickets"] });
}

export async function invalidateScoutDomain(qc: QueryClient) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: ["admin", "scouts"] }),
    qc.invalidateQueries({ queryKey: ["admin", "overview"] }),
  ]);
}
