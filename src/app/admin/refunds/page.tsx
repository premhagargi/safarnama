"use client";

import React, { useState, useTransition, useMemo } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateRefundDomain } from "@/lib/admin-query";
import { CrmMetricCard } from "@/components/admin/crm/CrmMetricCard";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";

interface RefundRecord {
  id: string;
  refundNumber: string;
  gatewayRefundId: string | null;
  bookingNumber: string;
  leadName: string;
  leadEmail: string;
  packageName: string;
  destination: string;
  amount: number;
  deductionAmount: number;
  originalPaymentAmount: number;
  gatewayPaymentId: string | null;
  paymentMethod: string | null;
  currency: string;
  status: "PROCESSED" | "PENDING" | "FAILED";
  speed: string;
  speedProcessed: string | null;
  arn: string | null;
  reason: string;
  customReason: string | null;
  policyApplied: string | null;
  seatsRestored: number;
  adminNotes: string | null;
  createdAt: string;
  processedAt: string | null;
}

export default function AdminRefundsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reasonFilter, setReasonFilter] = useState("all");
  const [speedFilter, setSpeedFilter] = useState("all");
  const [selectedRefund, setSelectedRefund] = useState<RefundRecord | null>(null);

  const [isSyncing, startSyncTransition] = useTransition();
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const { data: gatewayHealth } = useQuery({
    queryKey: ["admin", "payment-health"],
    queryFn: async () => {
      const res = await fetch("/api/health/payment");
      const body = await res.json();
      return { ok: res.ok, ...body } as { ok: boolean; mode?: string; webhookSecretConfigured?: boolean; reason?: string };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const { data: refundsResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.refunds({
      page,
      limit: pageSize,
      status: statusFilter !== "all" ? statusFilter : undefined,
      reason: reasonFilter !== "all" ? reasonFilter : undefined,
      speed: speedFilter !== "all" ? speedFilter : undefined,
      q: searchQuery.trim() || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (statusFilter !== "all") sp.set("status", statusFilter);
      if (reasonFilter !== "all") sp.set("reason", reasonFilter);
      if (speedFilter !== "all") sp.set("speed", speedFilter);
      if (searchQuery.trim()) sp.set("q", searchQuery.trim());
      const res = await fetch(`/api/admin/refunds/?${sp.toString()}`);
      if (!res.ok) throw new Error("Failed to load refunds");
      const json = await res.json();
      return json.data || json;
    },
    placeholderData: keepPreviousData,
  });

  const refunds: RefundRecord[] = refundsResponse?.refunds || refundsResponse?.items || [];
  const totalRecords = refundsResponse?.total ?? refunds.length;
  const totalPages = refundsResponse?.totalPages ?? refundsResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));
  const summary = refundsResponse?.summary || {
    totalRefundedAmount: 0,
    totalDeductionsRetained: 0,
    totalRefundsCount: 0,
  };

  const handleSyncGateway = (refundId: string) => {
    setSyncFeedback(null);
    startSyncTransition(async () => {
      try {
        const res = await fetch(`/api/admin/refunds/${refundId}/sync/`, {
          method: "POST",
        });
        const json = await res.json();
        const data = json.data || json;
        if (res.ok) {
          setSyncFeedback(`Reconciled: Status is ${data.status}, ARN: ${data.arn || "Pending bank issuance"}`);
          await invalidateRefundDomain(queryClient);
          if (selectedRefund && selectedRefund.id === refundId) {
            setSelectedRefund((prev) =>
              prev ? { ...prev, status: data.status, arn: data.arn } : null
            );
          }
          toast.success("Gateway Status Reconciled", {
            description: `Status: ${data.status} · Bank ARN: ${data.arn || "Pending bank issuance"}`,
          });
        } else {
          setSyncFeedback(`Sync notice: ${data.error || "Unable to sync"}`);
          toast.error("Gateway Sync Error", {
            description: data.error || "Unable to sync with payment gateway.",
          });
        }
      } catch (err: any) {
        setSyncFeedback(`Error: ${err.message}`);
        toast.error("Sync Failed", {
          description: err.message,
        });
      }
    });
  };

  const columns: Column<RefundRecord>[] = [
    {
      key: "refundNumber",
      header: "Refund #",
      sortable: true,
      render: (r: RefundRecord) => (
        <div>
          <span className="font-mono text-xs font-semibold text-slate-900 tracking-tight">
            {r.refundNumber}
          </span>
          <p className="text-[11px] text-slate-500 font-mono mt-0.5">
            {r.gatewayRefundId || "Pending Gateway"}
          </p>
        </div>
      ),
    },
    {
      key: "bookingNumber",
      header: "Guest & Booking",
      sortable: true,
      render: (r: RefundRecord) => (
        <div>
          <span className="text-xs font-medium text-slate-900 block">{r.leadName}</span>
          <span className="text-[11px] text-slate-500 font-mono">
            {r.bookingNumber} • {r.destination}
          </span>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Refund Disbursed",
      sortable: true,
      render: (r: RefundRecord) => (
        <div>
          <span className="text-xs font-semibold text-emerald-700 font-mono block">
            ₹{r.amount.toLocaleString("en-IN")}
          </span>
          {r.deductionAmount > 0 && (
            <span className="text-[10px] text-slate-500 block">
              Fee retained: ₹{r.deductionAmount.toLocaleString("en-IN")}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "arn",
      header: "Bank ARN / Reference",
      render: (r: RefundRecord) => (
        <div>
          {r.arn ? (
            <span className="font-mono text-[11px] bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded border border-slate-200">
              {r.arn}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 italic">Awaiting Bank ARN</span>
          )}
        </div>
      ),
    },
    {
      key: "speed",
      header: "Processing Speed",
      render: (r: RefundRecord) => {
        const isInstant = r.speed === "optimum" || r.speedProcessed === "instant";
        return (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
              isInstant
                ? "bg-amber-50 text-amber-800 border border-amber-200"
                : "bg-slate-100 text-slate-700 border border-slate-200"
            }`}
          >
            {isInstant ? "⚡ Instant (UPI/IMPS)" : "Standard (5–7d)"}
          </span>
        );
      },
    },
    {
      key: "reason",
      header: "Reason / Policy",
      render: (r: RefundRecord) => (
        <div>
          <span className="text-xs text-slate-800 block truncate max-w-[160px]">
            {r.reason.replace(/_/g, " ")}
          </span>
          {r.seatsRestored > 0 && (
            <span className="text-[10px] text-emerald-700 font-medium">
              +{r.seatsRestored} seat restored
            </span>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (r: RefundRecord) => {
        const color =
          r.status === "PROCESSED"
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : r.status === "FAILED"
            ? "bg-rose-50 text-rose-700 border-rose-200"
            : "bg-amber-50 text-amber-700 border-amber-200";
        return (
          <span
            className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border ${color}`}
          >
            {r.status}
          </span>
        );
      },
    },
    {
      key: "createdAt",
      header: "Date Issued",
      sortable: true,
      render: (r: RefundRecord) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {new Date(r.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
      ),
    },
  ];

  const filterOptions: FilterOption[] = [
    {
      key: "status",
      label: "Status",
      value: statusFilter,
      onChange: (val) => {
        setStatusFilter(val);
        setPage(1);
      },
      options: [
        { label: "All Statuses", value: "all" },
        { label: "Processed", value: "PROCESSED" },
        { label: "Pending", value: "PENDING" },
        { label: "Failed", value: "FAILED" },
      ],
    },
    {
      key: "reason",
      label: "Reason",
      value: reasonFilter,
      onChange: (val) => {
        setReasonFilter(val);
        setPage(1);
      },
      options: [
        { label: "All Reasons", value: "all" },
        { label: "Guest Cancellation", value: "GUEST_CANCELLATION" },
        { label: "Expedition Rescheduled", value: "EXPEDITION_RESCHEDULED" },
        { label: "Force Majeure", value: "FORCE_MAJEURE" },
        { label: "Medical Emergency", value: "MEDICAL_EMERGENCY" },
        { label: "Seat Adjustment", value: "SEAT_ADJUSTMENT" },
        { label: "Operator Goodwill", value: "OPERATOR_GOODWILL" },
        { label: "Duplicate Payment", value: "DUPLICATE_PAYMENT" },
      ],
    },
    {
      key: "speed",
      label: "Speed",
      value: speedFilter,
      onChange: (val) => {
        setSpeedFilter(val);
        setPage(1);
      },
      options: [
        { label: "All Speeds", value: "all" },
        { label: "Instant (Optimum)", value: "optimum" },
        { label: "Normal (5–7d)", value: "normal" },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Refunds & Reversals</h1>
          <p className="text-xs text-slate-500">
            End-to-end Razorpay payout tracking, instant reversals, bank ARN reconciliation, and seat recovery.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60"
        >
          {isFetching ? <Spinner size={13} className="text-slate-500" /> : null}
          {isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <CrmMetricCard
          title="Total Disbursed"
          value={`₹${summary.totalRefundedAmount.toLocaleString("en-IN")}`}
          subtext="Disbursed back to guest accounts"
          icon={<Icon name="undo" size={20} strokeWidth={1.8} />}
        />
        <CrmMetricCard
          title="Retained Fees"
          value={`₹${summary.totalDeductionsRetained.toLocaleString("en-IN")}`}
          subtext="Retained per cancellation schedules"
          icon={<Icon name="wallet" size={20} strokeWidth={1.8} />}
        />
        <CrmMetricCard
          title="Total Reversals"
          value={String(summary.totalRefundsCount)}
          subtext="Gateway transaction events"
          icon={<Icon name="refresh" size={20} strokeWidth={1.8} />}
        />
        <CrmMetricCard
          title="Gateway Status"
          value={gatewayHealth === undefined ? "Checking…" : gatewayHealth.ok ? "Razorpay Active" : "Razorpay Down"}
          chip={gatewayHealth?.ok ? (gatewayHealth.mode === "live" ? "Live mode" : "Test mode") : undefined}
          subtext={
            gatewayHealth === undefined
              ? "Checking gateway connectivity…"
              : gatewayHealth.ok
              ? `Webhook ${gatewayHealth.webhookSecretConfigured ? "configured" : "NOT configured"}`
              : gatewayHealth.reason || "Gateway unreachable"
          }
          icon={<Icon name="rupee" size={20} strokeWidth={1.8} />}
        />
      </div>

      {/* Filter Toolbar */}
      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search by refund #, booking #, guest name, ARN…"
        filters={filterOptions}
        onResetFilters={() => {
          setSearchQuery("");
          setStatusFilter("all");
          setReasonFilter("all");
          setSpeedFilter("all");
          setPage(1);
        }}
      />

      {/* Refunds Data Table */}
      <CrmDataTable
        data={refunds}
        columns={columns}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No refunds on record matching the selected filters."
        onRowClick={(r) => setSelectedRefund(r)}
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

      {/* Slide-over Refund Inspector */}
      <CrmSlideOver
        isOpen={Boolean(selectedRefund)}
        onClose={() => {
          setSelectedRefund(null);
          setSyncFeedback(null);
        }}
        title={selectedRefund?.refundNumber || "Refund Details"}
        subtitle={
          selectedRefund
            ? `Disbursed for Booking ${selectedRefund.bookingNumber}`
            : undefined
        }
        footer={
          selectedRefund ? (
            <div className="flex justify-between items-center w-full">
              <button
                type="button"
                onClick={() => handleSyncGateway(selectedRefund.id)}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition shadow-2xs"
              >
                {isSyncing ? <Spinner size={13} className="text-slate-600" /> : null}
                Reconcile Bank Status (Sync)
              </button>
              <button
                type="button"
                onClick={() => setSelectedRefund(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          ) : undefined
        }
      >
        {selectedRefund && (
          <div className="space-y-6">
            {syncFeedback && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
                {syncFeedback}
              </div>
            )}

            {/* Financial Summary Card */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Net Disbursed
                </span>
                <span className="text-xl font-bold font-mono text-emerald-700">
                  ₹{selectedRefund.amount.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="h-px bg-slate-200" />
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Original Payment</span>
                  <span className="font-mono font-medium text-slate-900">
                    ₹{selectedRefund.originalPaymentAmount.toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Cancellation Fee</span>
                  <span className="font-mono font-medium text-slate-900">
                    ₹{selectedRefund.deductionAmount.toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Disbursement Speed</span>
                  <span className="font-medium text-slate-900 capitalize">
                    {selectedRefund.speed === "optimum" ? "⚡ Instant Payout" : "Standard Banking"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Seats Restored</span>
                  <span className="font-medium text-emerald-700">
                    +{selectedRefund.seatsRestored} to inventory
                  </span>
                </div>
              </div>
            </div>

            {/* Bank Tracking Details */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                Bank & Gateway Tracking
              </h4>
              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2 text-xs font-mono">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-sans">Razorpay Refund ID</span>
                  <span className="font-medium text-slate-900">
                    {selectedRefund.gatewayRefundId || "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-sans">Acquirer Reference (ARN)</span>
                  <span className="font-semibold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                    {selectedRefund.arn || "Awaiting Bank ARN"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-sans">Gateway Payment ID</span>
                  <span className="text-slate-700">
                    {selectedRefund.gatewayPaymentId || "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Guest & Circuit Details */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                Traveller & Itinerary
              </h4>
              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Lead Traveller</span>
                  <span className="font-medium text-slate-900">{selectedRefund.leadName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Email Address</span>
                  <span className="font-medium text-slate-900">{selectedRefund.leadEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Booking Reference</span>
                  <span className="font-mono font-medium text-slate-900">
                    {selectedRefund.bookingNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Expedition Circuit</span>
                  <span className="font-medium text-slate-900">
                    {selectedRefund.packageName} ({selectedRefund.destination})
                  </span>
                </div>
              </div>
            </div>

            {/* Audit & Notes */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                Audit Trail & Policy Applied
              </h4>
              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Reason Categorization</span>
                  <span className="font-medium text-slate-900">
                    {selectedRefund.reason.replace(/_/g, " ")}
                  </span>
                </div>
                {selectedRefund.policyApplied && (
                  <div>
                    <span className="text-slate-500 block">Policy Schedule</span>
                    <span className="text-slate-700">{selectedRefund.policyApplied}</span>
                  </div>
                )}
                {selectedRefund.adminNotes && (
                  <div>
                    <span className="text-slate-500 block">Concierge Internal Notes</span>
                    <p className="mt-1 p-2 bg-slate-50 rounded border border-slate-200 text-slate-800 text-[11px] leading-relaxed">
                      {selectedRefund.adminNotes}
                    </p>
                  </div>
                )}
                <div className="text-[11px] text-slate-400 pt-1">
                  Issued on {new Date(selectedRefund.createdAt).toLocaleString("en-IN")}
                </div>
              </div>
            </div>
          </div>
        )}
      </CrmSlideOver>
    </div>
  );
}
