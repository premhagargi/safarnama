"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateScoutDomain } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar } from "@/components/admin/crm/CrmFilterBar";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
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
  const {
    page,
    pageSize,
    searchInput,
    debouncedSearch,
    setSearchQuery,
    setPage,
    setPageSize,
    resetFilters,
  } = useListFilters({ defaultFilters: {} });

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalScout, setEditModalScout] = useState<ScoutItem | null>(null);
  const [pointsModalScout, setPointsModalScout] = useState<ScoutItem | null>(null);

  // Create Scout form states
  const [scoutName, setScoutName] = useState("");
  const [scoutEmail, setScoutEmail] = useState("");
  const [scoutPhone, setScoutPhone] = useState("");
  const [scoutCohort, setScoutCohort] = useState("COHORT-2026-ALPHA");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit Scout form states
  const [editName, setEditName] = useState("");
  const [editCohort, setEditCohort] = useState("");
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Award Points form states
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
      q: debouncedSearch || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (debouncedSearch) sp.set("q", debouncedSearch);
      return await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        scouts?: ScoutItem[];
        items?: ScoutItem[];
      }>(`/api/admin/scouts?${sp.toString()}`);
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
      toast.error("Scout Creation Failed", { description: msg });
    } finally {
      setCreating(false);
    }
  };

  const handleOpenEditModal = (scout: ScoutItem) => {
    setEditModalScout(scout);
    setEditName(scout.name);
    setEditCohort(scout.cohort === "—" ? "" : scout.cohort);
    setEditError(null);
  };

  const handleEditScout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalScout) return;
    setEditing(true);
    setEditError(null);
    try {
      await api(`/api/admin/scouts/${editModalScout.id}`, {
        method: "PATCH",
        body: {
          name: editName.trim(),
          cohort: editCohort.trim(),
        },
      });
      const updatedName = editName.trim();
      setEditModalScout(null);
      await invalidateScoutDomain(queryClient);
      toast.success("Scout Updated", {
        description: `Updated profile for ${updatedName}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update scout.";
      setEditError(msg);
      toast.error("Update Failed", { description: msg });
    } finally {
      setEditing(false);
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
      toast.error("Points Award Failed", { description: msg });
    } finally {
      setAwarding(false);
    }
  };

  const columns: Column<ScoutItem>[] = [
    {
      key: "name",
      header: "Scout profile",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-[0.6875rem] text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: "referralCode",
      header: "Referral code",
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="rounded-[var(--radius-control)] border border-slate-200 bg-slate-50 px-2 py-0.5 font-[family-name:var(--font-mono)] text-xs font-bold text-slate-900">
            {row.referralCode}
          </span>
          <button
            type="button"
            onClick={() => handleCopyLink(row.referralCode)}
            title="Copy unique referral link"
            className={`inline-flex items-center gap-1 text-[0.6875rem] font-semibold transition-colors cursor-pointer ${
              copiedCode === row.referralCode
                ? "text-emerald-700"
                : "text-brand-crimson hover:underline"
            }`}
          >
            {copiedCode === row.referralCode ? (
              <>
                <Icon name="check" size={12} strokeWidth={2.2} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Icon name="copy" size={12} strokeWidth={2} />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      ),
    },
    {
      key: "cohort",
      header: "Cohort",
      render: (row) => (
        <span className="font-[family-name:var(--font-mono)] text-xs text-slate-700">
          {row.cohort}
        </span>
      ),
    },
    {
      key: "pointsBalance",
      header: "Reward points",
      render: (row) => (
        <span className="text-sm font-bold text-slate-900">
          {row.pointsBalance} pts
        </span>
      ),
    },
    {
      key: "bookingsCount",
      header: "Bookings",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700">
          {row.bookingsCount} confirmed
        </span>
      ),
    },
    {
      key: "totalEarningsInr",
      header: "Earnings paid",
      render: (row) => (
        <span className="text-xs font-semibold text-emerald-700">
          {rupees(row.totalEarningsInr)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Manage",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenEditModal(row)}
            className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
          >
            <Icon name="edit" size={12} strokeWidth={2} />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => setPointsModalScout(row)}
            className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
          >
            <Icon name="plus" size={12} strokeWidth={2} />
            <span>Award points</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Scouts &amp; Partners</h1>
          <p className="text-xs text-slate-500">
            Field ambassadors, intern referral attribution, and commission reward management.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60 cursor-pointer"
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-3.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep shadow-xs cursor-pointer"
          >
            <Icon name="plus" size={14} strokeWidth={2} />
            <span>Add new scout</span>
          </button>
        </div>
      </div>

      <CrmFilterBar
        searchQuery={searchInput}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Filter scouts by name, email, code, cohort…"
        onResetFilters={resetFilters}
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
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
      />

      {/* Modal: Add New Scout */}
      {createModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setCreateModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Add new scout</h3>
                <p className="text-xs text-slate-500 mt-0.5">Issues a unique branded referral code.</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close modal"
                className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <Icon name="close" size={16} strokeWidth={2} />
              </button>
            </div>

            {createError && (
              <div className="mt-3 rounded-[var(--radius-control)] bg-red-50 border border-red-200 p-2.5 text-xs text-red-800">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateScout} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Maya Verma"
                  value={scoutName}
                  onChange={(e) => setScoutName(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="maya@domain.com"
                  value={scoutEmail}
                  onChange={(e) => setScoutEmail(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Phone (with country code)
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={scoutPhone}
                  onChange={(e) => setScoutPhone(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Assigned cohort tag
                </label>
                <input
                  type="text"
                  required
                  placeholder="COHORT-2026-ALPHA"
                  value={scoutCohort}
                  onChange={(e) => setScoutCohort(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson font-[family-name:var(--font-mono)]"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-[var(--radius-control)] border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep disabled:opacity-60 shadow-xs cursor-pointer"
                >
                  {creating && <Spinner size={14} className="text-white" />}
                  <span>Create scout</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Scout */}
      {editModalScout && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setEditModalScout(null)}
          />
          <div className="relative w-full max-w-sm rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit scout</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  <span className="font-[family-name:var(--font-mono)] font-semibold text-slate-700">
                    {editModalScout.referralCode}
                  </span>{" "}
                  · {editModalScout.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalScout(null)}
                aria-label="Close modal"
                className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <Icon name="close" size={16} strokeWidth={2} />
              </button>
            </div>

            {editError && (
              <div className="mt-3 rounded-[var(--radius-control)] bg-red-50 border border-red-200 p-2.5 text-xs text-red-800">
                {editError}
              </div>
            )}

            <form onSubmit={handleEditScout} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Assigned cohort tag
                </label>
                <input
                  type="text"
                  required
                  value={editCohort}
                  onChange={(e) => setEditCohort(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson font-[family-name:var(--font-mono)]"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModalScout(null)}
                  className="rounded-[var(--radius-control)] border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editing}
                  className="flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep disabled:opacity-60 shadow-xs cursor-pointer"
                >
                  {editing && <Spinner size={14} className="text-white" />}
                  <span>Save changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Award Points */}
      {pointsModalScout && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setPointsModalScout(null)}
          />
          <div className="relative w-full max-w-sm rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Award points</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  To <strong className="text-slate-800">{pointsModalScout.name}</strong> (
                  <span className="font-[family-name:var(--font-mono)]">
                    {pointsModalScout.referralCode}
                  </span>
                  )
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPointsModalScout(null)}
                aria-label="Close modal"
                className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <Icon name="close" size={16} strokeWidth={2} />
              </button>
            </div>

            <form onSubmit={handleAwardPoints} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Points amount
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={pointsAmount}
                  onChange={(e) => setPointsAmount(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Reason / attribution note
                </label>
                <input
                  type="text"
                  required
                  value={pointsReason}
                  onChange={(e) => setPointsReason(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-brand-crimson"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPointsModalScout(null)}
                  className="rounded-[var(--radius-control)] border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={awarding}
                  className="flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep disabled:opacity-60 shadow-xs cursor-pointer"
                >
                  {awarding && <Spinner size={14} className="text-white" />}
                  <span>Issue points</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
