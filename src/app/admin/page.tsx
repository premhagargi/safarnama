"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { CrmMetricCard } from "@/components/admin/crm/CrmMetricCard";
import { Spinner } from "@/components/ui/Spinner";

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
    pointsIssued?: number;
  };
  scoutsLeaderboard?: any[];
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
        <Spinner size={26} className="text-indigo-600" />
        <p className="text-xs font-medium text-slate-500">Loading financial metrics…</p>
      </div>
    );
  }

  if (error || !data) {
    const errorMsg = error instanceof Error ? error.message : "No overview data available.";
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800">
        <p>{errorMsg}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-rose-700 border border-rose-300 shadow-2xs"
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
    seatsHeld: data.capacity?.seatsHeld ?? data.capacity?.seatsOccupied ?? 0,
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
    pointsIssued: data.scouts?.pointsIssued ?? 0,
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
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60"
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
          <Link
            href="/admin/inquiries"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
          >
            <span>View All Leads</span>
            <span>→</span>
          </Link>
          <Link
            href="/admin/bookings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs"
          >
            <span>View All Bookings</span>
            <span>→</span>
          </Link>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CrmMetricCard
          title="Gross Booking Volume"
          value={rupees(financials.grossRevenueInr)}
          delta="+14.2%"
          isPositive={true}
          subtext={`${financials.bookings.confirmed} confirmed bookings`}
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          }
        />
        <CrmMetricCard
          title="Capacity Load Factor"
          value={`${capacity.loadFactorPct}%`}
          delta={`${capacity.seatsHeld} / ${capacity.totalSeats} seats`}
          isPositive={capacity.loadFactorPct >= 60}
          subtext={`${capacity.seatsAvailable} departures remaining`}
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          }
        />
        <CrmMetricCard
          title="Active Inquiries"
          value={inquiries.total}
          delta={`${inquiries.lead} leads, ${inquiries.trip} custom`}
          isPositive={true}
          subtext="Lead intake across circuits"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          }
        />
        <CrmMetricCard
          title="Scout Network"
          value={scouts.total}
          delta={`${scouts.activeReferrals} referrals`}
          isPositive={true}
          subtext={`${scouts.pointsIssued} rewards points`}
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          }
        />
      </div>

      {/* Reservation Status Breakdown */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Reservation Pipeline Breakdown
        </h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 divide-x divide-slate-100">
          <div className="pr-4">
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">Confirmed</span>
            <p className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-bold text-emerald-600">
              {financials.bookings.confirmed}
            </p>
          </div>
          <div className="px-4">
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">Initiated</span>
            <p className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-bold text-amber-600">
              {financials.bookings.paymentInitiated}
            </p>
          </div>
          <div className="px-4">
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">Pending</span>
            <p className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-bold text-slate-700">
              {financials.bookings.pending}
            </p>
          </div>
          <div className="pl-4">
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">Cancelled</span>
            <p className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-bold text-slate-400">
              {financials.bookings.cancelled}
            </p>
          </div>
        </div>
      </div>

      {/* Live Activity Feeds: Recent Bookings & Inquiries */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Bookings */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Recent Reservations</h3>
              <Link href="/admin/bookings" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                View all →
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
                      <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] text-slate-500">
                        {b.bookingNumber} · {b.pax} seat{b.pax > 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="text-right flex-none">
                      <p className="font-[family-name:var(--font-mono)] text-xs font-semibold text-slate-900">
                        {rupees(b.totalAmountInr)}
                      </p>
                      <span
                        className={`inline-block mt-0.5 rounded px-1.5 py-0.2 font-[family-name:var(--font-mono)] text-[0.625rem] font-semibold uppercase ${
                          b.status === "CONFIRMED"
                            ? "bg-emerald-50 text-emerald-700"
                            : b.status === "PAYMENT_INITIATED"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recent Inquiries */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Latest Inquiries & Leads</h3>
              <Link href="/admin/inquiries" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                View all →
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
                      <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] text-slate-500">
                        {inq.phone}
                      </p>
                    </div>
                    <div className="text-right flex-none">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] font-medium text-slate-700 uppercase">
                        {inq.kind}
                      </span>
                      <p className="mt-0.5 text-[0.625rem] text-slate-400 font-mono">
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
