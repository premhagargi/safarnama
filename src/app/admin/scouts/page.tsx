"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateScoutDomain } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar } from "@/components/admin/crm/CrmFilterBar";
import { Spinner } from "@/components/ui/Spinner";
import { rupees } from "@/lib/format";
import { toast } from "sonner";

interface ScoutItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  referralCode: string;
  cohort: string;
  pointsBalance: number;
  bookingsCount: number;
  totalEarningsInr: number;
  createdAt: string;
}

export default function AdminScoutsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [pointsModalScout, setPointsModalScout] = useState<ScoutItem | null>(null);

  // Form states: Create Scout
  const [scoutName, setScoutName] = useState("");
  const [scoutEmail, setScoutEmail] = useState("");
  const [scoutPhone, setScoutPhone] = useState("");
  const [scoutCohort, setScoutCohort] = useState("COHORT-2026-ALPHA");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Form states: Award Points
  const [pointsAmount, setPointsAmount] = useState(500);
  const [pointsReason, setPointsReason] = useState("Direct referral bonus");
  const [awarding, setAwarding] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopyLink = (code: string) => {
    const url = `https://onexdestiny.com/r/${code}`;
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedCode(code);
      toast.success("Referral Link Copied", { description: url });
      setTimeout(() => setCopiedCode(null), 2500);
    } else {
      toast.error("Clipboard Unavailable", { description: url });
    }
  };

  const { data: scoutsResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.scouts({
      page,
      limit: pageSize,
      q: searchQuery.trim() || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (searchQuery.trim()) sp.set("q", searchQuery.trim());
      const res = await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        scouts?: ScoutItem[];
        items?: ScoutItem[];
      }>(`/api/admin/scouts?${sp.toString()}`);
      return res;
    },
    placeholderData: keepPreviousData,
  });

  const scouts: ScoutItem[] = scoutsResponse?.scouts || scoutsResponse?.items || [];
  const totalRecords = scoutsResponse?.total ?? scouts.length;
  const totalPages = scoutsResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  const handleCreateScout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      await api("/api/admin/scouts/create", {
        body: {
          name: scoutName.trim(),
          email: scoutEmail.trim(),
          phone: scoutPhone.trim(),
          cohort: scoutCohort.trim(),
        },
      });
      const createdName = scoutName.trim();
      setCreateModalOpen(false);
      setScoutName("");
      setScoutEmail("");
      setScoutPhone("");
      await invalidateScoutDomain(queryClient);
      toast.success("Scout Ambassador Created", {
        description: `${createdName} onboarded with an active referral link.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create scout.";
      setCreateError(msg);
      toast.error("Scout Creation Failed", {
        description: msg,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleAwardPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pointsModalScout) return;
    setAwarding(true);
    try {
      await api(`/api/admin/scouts/${pointsModalScout.id}/rewards`, {
        body: {
          points: Number(pointsAmount),
          reason: pointsReason,
          data: {
            type: "POINTS",
            amount: Number(pointsAmount),
            title: pointsReason || "Points Awarded",
            notes: pointsReason,
          },
          status: "APPROVED",
        },
      });
      const recipient = pointsModalScout.name;
      const pts = pointsAmount;
      setPointsModalScout(null);
      await invalidateScoutDomain(queryClient);
      toast.success("Reward Points Awarded", {
        description: `${pts} points granted to ${recipient}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to award points.";
      toast.error("Points Award Failed", {
        description: msg,
      });
    } finally {
      setAwarding(false);
    }
  };

  const columns: Column<ScoutItem>[] = [
    {
      key: "name",
      header: "Scout Profile",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] text-slate-500">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      key: "referralCode",
      header: "Referral Code",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-[family-name:var(--font-mono)] text-xs font-bold text-indigo-700">
            {row.referralCode}
          </span>
          <button
            type="button"
            onClick={() => handleCopyLink(row.referralCode)}
            title="Copy unique referral link"
            className={`text-[0.6875rem] font-semibold transition-colors cursor-pointer ${
              copiedCode === row.referralCode ? "text-emerald-600 font-bold" : "text-indigo-600 hover:text-indigo-800 underline"
            }`}
          >
            {copiedCode === row.referralCode ? "✓ Copied" : "Copy"}
          </button>
        </div>
      ),
    },
    {
      key: "cohort",
      header: "Assigned Cohort",
      sortable: true,
      render: (row) => (
        <span className="font-[family-name:var(--font-mono)] text-xs text-slate-700">
          {row.cohort}
        </span>
      ),
    },
    {
      key: "pointsBalance",
      header: "Reward Points",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-[family-name:var(--font-mono)] text-sm font-bold text-slate-900">
            {row.pointsBalance} pts
          </span>
        </div>
      ),
    },
    {
      key: "bookingsCount",
      header: "Bookings",
      sortable: true,
      render: (row) => (
        <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-slate-700">
          {row.bookingsCount} confirmed
        </span>
      ),
    },
    {
      key: "totalEarningsInr",
      header: "Earnings Paid",
      sortable: true,
      render: (row) => (
        <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-emerald-700">
          {rupees(row.totalEarningsInr)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Manage",
      render: (row) => (
        <button
          type="button"
          onClick={() => setPointsModalScout(row)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
        >
          + Award Points
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Scout & Affiliate Program</h1>
          <p className="text-xs text-slate-500">
            Field ambassadors, intern referral attribution, and commission reward management.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60"
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs"
          >
            <span>+ Add New Scout</span>
          </button>
        </div>
      </div>

      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Filter scouts by name, email, code, cohort…"
        onResetFilters={() => {
          setSearchQuery("");
          setPage(1);
        }}
      />

      <CrmDataTable
        columns={columns}
        data={scouts}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No scouts registered in system."
        serverPagination={{
          page,
          pageSize,
          total: totalRecords,
          totalPages,
          onPageChange: (p) => setPage(p),
          onPageSizeChange: (s) => {
            setPageSize(s);
            setPage(1);
          },
        }}
      />

      {/* Modal: Add New Scout */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs" onClick={() => setCreateModalOpen(false)} />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">Add New Scout</h3>
            <p className="text-xs text-slate-500 mt-0.5">Issues a unique branded referral code.</p>

            {createError && (
              <div className="mt-3 rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-800">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateScout} className="mt-4 space-y-3.5">
              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Maya Verma"
                  value={scoutName}
                  onChange={(e) => setScoutName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="maya@domain.com"
                  value={scoutEmail}
                  onChange={(e) => setScoutEmail(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                  Phone (with country code)
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={scoutPhone}
                  onChange={(e) => setScoutPhone(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                  Assigned Cohort Tag
                </label>
                <input
                  type="text"
                  required
                  placeholder="COHORT-2026-ALPHA"
                  value={scoutCohort}
                  onChange={(e) => setScoutCohort(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-indigo-600 font-mono"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 shadow-xs"
                >
                  {creating && <Spinner size={14} className="text-white" />}
                  <span>Create Scout</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Award Points */}
      {pointsModalScout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs" onClick={() => setPointsModalScout(null)} />
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">Award Points</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              To <strong className="text-slate-800">{pointsModalScout.name}</strong> ({pointsModalScout.referralCode})
            </p>

            <form onSubmit={handleAwardPoints} className="mt-4 space-y-3.5">
              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                  Points Amount
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={pointsAmount}
                  onChange={(e) => setPointsAmount(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-indigo-600 font-mono"
                />
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                  Reason / Attribution Note
                </label>
                <input
                  type="text"
                  required
                  value={pointsReason}
                  onChange={(e) => setPointsReason(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-indigo-600"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPointsModalScout(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={awarding}
                  className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 shadow-xs"
                >
                  {awarding && <Spinner size={14} className="text-white" />}
                  <span>Issue Points</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
