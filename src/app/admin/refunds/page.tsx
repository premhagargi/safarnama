"use client";

import React, { useEffect, useState, useCallback, useTransition, useMemo } from "react";
import { CrmMetricCard } from "@/components/admin/crm/CrmMetricCard";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { Spinner } from "@/components/ui/Spinner";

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
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reasonFilter, setReasonFilter] = useState("all");
  const [speedFilter, setSpeedFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRefund, setSelectedRefund] = useState<RefundRecord | null>(null);
  const [summary, setSummary] = useState({
    totalRefundedAmount: 0,
    totalDeductionsRetained: 0,
    totalRefundsCount: 0,
  });

  const [isSyncing, startSyncTransition] = useTransition();
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const fetchRefunds = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/refunds/?limit=100");
      if (!res.ok) throw new Error("Failed to load refunds");
      const json = await res.json();
      const data = json.data || json;

      setRefunds(data.refunds || []);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (e) {
      console.error("Failed to fetch refunds:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRefunds();
  }, [fetchRefunds]);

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
          fetchRefunds();
          if (selectedRefund && selectedRefund.id === refundId) {
            setSelectedRefund((prev) =>
              prev ? { ...prev, status: data.status, arn: data.arn } : null
            );
          }
        } else {
          setSyncFeedback(`Sync notice: ${data.error || "Unable to sync"}`);
        }
      } catch (err: any) {
        setSyncFeedback(`Error: ${err.message}`);
      }
    });
  };

  const filteredRefunds = useMemo(() => {
    return refunds.filter((r) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          r.refundNumber?.toLowerCase().includes(q) ||
          r.gatewayRefundId?.toLowerCase().includes(q) ||
          r.arn?.toLowerCase().includes(q) ||
          r.bookingNumber?.toLowerCase().includes(q) ||
          r.leadName?.toLowerCase().includes(q) ||
          r.leadEmail?.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (statusFilter !== "all" && r.status !== statusFilter) {
        return false;
      }
      if (reasonFilter !== "all" && r.reason !== reasonFilter) {
        return false;
      }
      if (speedFilter !== "all" && r.speed !== speedFilter) {
        return false;
      }
      return true;
    });
  }, [refunds, searchQuery, statusFilter, reasonFilter, speedFilter]);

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
      onChange: setStatusFilter,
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
      onChange: setReasonFilter,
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
      onChange: setSpeedFilter,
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
          onClick={fetchRefunds}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
        >
          {isLoading ? <Spinner size={13} className="text-slate-500" /> : null}
          Refresh
        </button>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <CrmMetricCard
          title="Total Disbursed"
          value={`₹${summary.totalRefundedAmount.toLocaleString("en-IN")}`}
          subtext="Disbursed back to guest accounts"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M3 10h10a5 5 0 0 1 5 5v2" />
              <polyline points="7 6 3 10 7 14" />
            </svg>
          }
        />
        <CrmMetricCard
          title="Retained Fees"
          value={`₹${summary.totalDeductionsRetained.toLocaleString("en-IN")}`}
          subtext="Retained per cancellation schedules"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
          }
        />
        <CrmMetricCard
          title="Total Reversals"
          value={String(summary.totalRefundsCount)}
          subtext="Gateway transaction events"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
          }
        />
        <CrmMetricCard
          title="Gateway Status"
          value="Razorpay Active"
          delta="100%"
          isPositive={true}
          subtext="Instant IMPS/UPI routing supported"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          }
        />
      </div>

      {/* Filter Toolbar */}
      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by refund #, booking #, guest name, ARN…"
        filters={filterOptions}
        onResetFilters={() => {
          setSearchQuery("");
          setStatusFilter("all");
          setReasonFilter("all");
          setSpeedFilter("all");
        }}
      />

      {/* Refunds Data Table */}
      <CrmDataTable
        data={filteredRefunds}
        columns={columns}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No refunds on record matching the selected filters."
        onRowClick={(r) => setSelectedRefund(r)}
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
