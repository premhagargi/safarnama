"use client";

import { useQuery } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import type { ServiceHealth } from "@/lib/admin/contracts";

export type OverviewData = {
  overviewGeneratedAt?: string;
  service?: ServiceHealth;
  financials?: {
    grossRevenueInr?: number;
    bookings?: {
      confirmed?: number;
      pending?: number;
      paymentInitiated?: number;
      cancelled?: number;
      completed?: number;
      refundPending?: number;
      refunded?: number;
      expired?: number;
      total?: number;
    };
    refunds?: { totalRefundedInr?: number; count?: number };
  };
  capacity?: {
    totalSeats?: number;
    seatsHeld?: number;
    seatsOccupied?: number;
    seatsAvailable?: number;
    loadFactorPct?: number;
  };
  leads?: { total?: number; joinedToday?: number; joinedLast7Days?: number };
  inquiries?: { lead?: number; trip?: number; partner?: number; scout?: number; total?: number };
  scouts?: { total?: number; activeReferrals?: number; paidRewardsCount?: number };
  recent?: {
    bookings?: Array<{
      id: string;
      bookingNumber: string;
      guestName: string;
      circuitSlug: string;
      packageName?: string;
      pax: number;
      totalAmountInr: number;
      status: string;
      createdAt: string;
    }>;
    inquiries?: Array<{
      id: string;
      kind: string;
      name: string;
      phone: string;
      email: string | null;
      status: string;
      createdAt: string;
    }>;
  };
};

/** GET /api/admin/overview, shared by the dashboard and the sidebar's queue counts. */
export function useOverview() {
  return useQuery({
    queryKey: adminQueryKeys.overview(),
    queryFn: () => api<OverviewData>("/api/admin/overview"),
    refetchInterval: 60_000,
  });
}
