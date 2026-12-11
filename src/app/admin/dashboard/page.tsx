"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { displayKindLabel } from "@/lib/admin/status";
import { CrmMetricCard } from "@/components/admin/crm/CrmMetricCard";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";

interface OverviewData {
  financials?: {
    grossRevenueInr?: number;
    bookings?: {
      confirmed?: number;
      pending?: number;
      paymentInitiated?: number;
      cancelled?: number;
      total?: number;
    };
  };
  capacity?: {
    totalSeats?: number;
    seatsHeld?: number;
    seatsOccupied?: number;
    seatsAvailable?: number;
    loadFactorPct?: number;
    capacityFilledPercent?: number;
  };
  leads?: {
    total?: number;
    joinedToday?: number;
    joinedLast7Days?: number;
  };
  inquiries?: {
    lead?: number;
    trip?: number;
    support?: number;
    partner?: number;
    other?: number;
    total?: number;
  };
  scouts?: {
    total?: number;
    activeReferrals?: number;
    paidRewardsCount?: number;
  };
  scoutsLeaderboard?: unknown[];
  recent?: {
    bookings?: Array<{
      id: string;
      bookingNumber: string;
      guestName: string;
      circuitSlug: string;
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
}

export default function AdminDashboardPage() {
  const { me } = useSession();

  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery<OverviewData>({
    queryKey: adminQueryKeys.overview(),
    queryFn: async () => {
      return await api<OverviewData>("/api/admin/overview");
    },
    enabled: !!me && (me.role === "ADMIN" || me.role === "SUPER_ADMIN"),
  });

  if (me === undefined || (isLoading && (me?.role === "ADMIN" || me?.role === "SUPER_ADMIN"))) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Spinner size={26} className="text-brand-crimson" />
        <p className="text-xs font-medium text-slate-500">Loading financial metrics…</p>
      </div>
    );
  }

  if (error || !data) {
    const errorMsg = error instanceof Error ? error.message : "No overview data available.";
    return (
      <div className="rounded-[var(--radius-modal)] border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
        <p>{errorMsg}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-[var(--radius-control)] bg-white px-4 py-1.5 text-xs font-semibold text-red-700 border border-red-300 shadow-2xs cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const financials = {
    grossRevenueInr: data.financials?.grossRevenueInr ?? 0,
    bookings: {
      confirmed: data.financials?.bookings?.confirmed ?? 0,
      pending: data.financials?.bookings?.pending ?? 0,
      paymentInitiated: data.financials?.bookings?.paymentInitiated ?? 0,
      cancelled: data.financials?.bookings?.cancelled ?? 0,
      total: data.financials?.bookings?.total ?? 0,
    },
  };

  const capacity = {
    totalSeats: data.capacity?.totalSeats ?? 0,
    seatsSold: data.capacity?.seatsOccupied ?? 0,
    seatsHeld: data.capacity?.seatsHeld ?? 0,
    seatsAvailable: data.capacity?.seatsAvailable ?? 0,
    loadFactorPct: data.capacity?.loadFactorPct ?? data.capacity?.capacityFilledPercent ?? 0,
  };

  const inquiries = {
    lead: data.inquiries?.lead ?? 0,
    trip: data.inquiries?.trip ?? 0,
    support: data.inquiries?.support ?? 0,
    partner: data.inquiries?.partner ?? 0,
    other: data.inquiries?.other ?? 0,
    total: data.inquiries?.total ?? data.leads?.total ?? 0,
  };

  const scouts = {
    total: data.scouts?.total ?? data.scoutsLeaderboard?.length ?? 0,
    activeReferrals: data.scouts?.activeReferrals ?? 0,
    paidRewardsCount: data.scouts?.paidRewardsCount ?? 0,
  };

  const recent = {
    bookings: data.recent?.bookings ?? [],
    inquiries: data.recent?.inquiries ?? [],
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Executive Overview</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time pipeline metrics, reservations, and capacity load factors.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60 cursor-pointer"
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
          <Link
            href="/admin/inquiries"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
          >
            <span>View all leads</span>
            <Icon name="arrow" size={14} strokeWidth={2} />
          </Link>
          <Link
            href="/admin/bookings"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-3.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep shadow-xs"
          >
            <span>View all bookings</span>
            <Icon name="arrow" size={14} strokeWidth={2} />
          </Link>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CrmMetricCard
          title="Gross booking volume"
          value={rupees(financials.grossRevenueInr)}
          subtext={`${financials.bookings.confirmed} confirmed bookings`}
          icon={<Icon name="rupee" size={20} strokeWidth={1.9} />}
        />
        <CrmMetricCard
          title="Capacity load factor"
          value={`${capacity.loadFactorPct}%`}
          chip={`${capacity.seatsSold} / ${capacity.totalSeats} sold`}
          subtext={`${capacity.seatsHeld} on hold · ${capacity.seatsAvailable} available`}
          icon={<Icon name="users" size={20} strokeWidth={1.9} />}
        />
        <CrmMetricCard
          title="Active inquiries"
          value={inquiries.total}
          chip={`${inquiries.lead} leads, ${inquiries.trip} custom`}
          subtext="Lead intake across circuits"
          icon={<Icon name="mail" size={20} strokeWidth={1.9} />}
        />
        <CrmMetricCard
          title="Scout network"
          value={scouts.total}
          chip={`${scouts.activeReferrals} referrals`}
          subtext={`${scouts.paidRewardsCount} rewards paid out`}
          icon={<Icon name="star" size={20} strokeWidth={1.9} />}
        />
      </div>

      {/* Reservation Status Breakdown */}
      <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-xs font-semibold text-slate-600 mb-3">
          Reservation pipeline breakdown
        </h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 divide-x divide-slate-100">
          <div className="pr-4">
            <span className="text-xs font-medium text-slate-500">Confirmed</span>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {financials.bookings.confirmed}
            </p>
          </div>
          <div className="px-4">
            <span className="text-xs font-medium text-slate-500">Payment processing</span>
            <p className="mt-1 text-2xl font-bold text-amber-700">
              {financials.bookings.paymentInitiated}
            </p>
          </div>
          <div className="px-4">
            <span className="text-xs font-medium text-slate-500">Pending</span>
            <p className="mt-1 text-2xl font-bold text-slate-700">
              {financials.bookings.pending}
            </p>
          </div>
          <div className="pl-4">
            <span className="text-xs font-medium text-slate-500">Cancelled</span>
            <p className="mt-1 text-2xl font-bold text-slate-500">
              {financials.bookings.cancelled}
            </p>
          </div>
        </div>
      </div>

      {/* Live Activity Feeds: Recent Bookings & Inquiries */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Bookings */}
        <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-xs font-semibold text-slate-700">Recent reservations</h3>
              <Link
                href="/admin/bookings"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-crimson hover:underline"
              >
                <span>View all</span>
                <Icon name="arrow" size={12} strokeWidth={2} />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {recent.bookings.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">No reservations recorded yet.</p>
              ) : (
                recent.bookings.slice(0, 5).map((b) => (
                  <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{b.guestName}</p>
                      <p className="text-[0.6875rem] text-slate-500">
                        <span className="font-[family-name:var(--font-mono)]">{b.bookingNumber}</span> ·{" "}
                        {b.pax} seat{b.pax > 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="text-right flex-none">
                      <p className="text-xs font-semibold text-slate-900 mb-1">
                        {rupees(b.totalAmountInr)}
                      </p>
                      <StatusBadge status={b.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recent Inquiries */}
        <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-xs font-semibold text-slate-700">Latest inquiries &amp; leads</h3>
              <Link
                href="/admin/inquiries"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-crimson hover:underline"
              >
                <span>View all</span>
                <Icon name="arrow" size={12} strokeWidth={2} />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {recent.inquiries.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">No inquiries received yet.</p>
              ) : (
                recent.inquiries.slice(0, 5).map((inq) => (
                  <div key={inq.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{inq.name}</p>
                      <p className="text-[0.6875rem] text-slate-500">{inq.phone}</p>
                    </div>
                    <div className="text-right flex-none">
                      <span className="rounded-[var(--radius-control)] bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-700">
                        {displayKindLabel(inq.kind)}
                      </span>
                      <p className="mt-1 text-[0.6875rem] text-slate-400">
                        {new Date(inq.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
