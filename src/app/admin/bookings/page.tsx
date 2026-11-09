"use client";

import React, { useState, useMemo } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateBookingDomain } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";

interface BookingItem {
  id: string;
  bookingNumber: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  circuitSlug: string;
  pax: number;
  totalAmountInr: number;
  discountInr: number;
  status: "PENDING" | "PAYMENT_INITIATED" | "CONFIRMED" | "CANCELLED" | "REFUNDED" | "REFUND_PENDING";
  paymentId: string | null;
  orderId: string | null;
  createdAt: string;
  guestToken?: string;
  scout?: { name: string; code: string } | null;
}

export default function AdminBookingsPage() {
  const { me } = useSession();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeItem, setActiveItem] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Refund Modal State
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [refundBooking, setRefundBooking] = useState<BookingItem | null>(null);
  const [refundQuote, setRefundQuote] = useState<any>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundSuccess, setRefundSuccess] = useState<any>(null);

  // Refund Form Fields
  const [refundType, setRefundType] = useState<"full" | "partial">("full");
  const [refundAmountInput, setRefundAmountInput] = useState<string>("");
  const [refundSpeed, setRefundSpeed] = useState<"normal" | "optimum">("optimum");
  const [refundReason, setRefundReason] = useState<string>("GUEST_CANCELLATION");
  const [customDeduction, setCustomDeduction] = useState<string>("0");
  const [seatsToRestore, setSeatsToRestore] = useState<number>(1);
  const [restoreSeatsChecked, setRestoreSeatsChecked] = useState<boolean>(true);
  const [refundNotes, setRefundNotes] = useState<string>("");

  const { data: bookingsResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.bookings({
      page,
      limit: pageSize,
      status: statusFilter !== "all" ? statusFilter : undefined,
      q: searchQuery.trim() || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (statusFilter && statusFilter !== "all") sp.set("status", statusFilter);
      if (searchQuery.trim()) sp.set("q", searchQuery.trim());
      const res = await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        bookings?: any[];
        items?: any[];
      }>(`/api/admin/bookings?${sp.toString()}`);
      return res;
    },
    enabled: !!me && (me.role === "ADMIN" || me.role === "SUPER_ADMIN"),
    placeholderData: keepPreviousData,
  });

  const rawList = bookingsResponse?.bookings || bookingsResponse?.items || [];
  const bookings: BookingItem[] = useMemo(() => {
    return rawList.map((b: any) => ({
      id: b.id || b.bookingNumber,
      bookingNumber: b.bookingNumber,
      guestName: b.guestName || b.leadName || "—",
      guestEmail: b.guestEmail || b.leadEmail || "—",
      guestPhone: b.guestPhone || b.leadPhone || "—",
      circuitSlug: b.circuitSlug || b.package?.slug || "—",
      pax: b.pax ?? b.travellers ?? 1,
      totalAmountInr: b.totalAmountInr ?? b.totalAmount ?? 0,
      discountInr: b.discountInr ?? 0,
      status: b.status || "PENDING",
      paymentId: b.paymentId || b.payments?.[0]?.gatewayPaymentId || null,
      orderId: b.orderId || b.payments?.[0]?.gatewayOrderId || null,
      createdAt: b.createdAt || new Date().toISOString(),
      scout: b.scout || null,
    }));
  }, [rawList]);

  const totalRecords = bookingsResponse?.total ?? bookings.length;
  const totalPages = bookingsResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  const handleOpenRefundModal = async (booking: BookingItem) => {
    setRefundBooking(booking);
    setRefundError(null);
    setRefundSuccess(null);
    setRefundType("full");
    setRefundAmountInput(String(booking.totalAmountInr));
    setSeatsToRestore(booking.pax);
    setRestoreSeatsChecked(true);
    setIsRefundModalOpen(true);
    setIsLoadingQuote(true);

    try {
      const res = await fetch("/api/admin/refunds/preview/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingNumber: booking.bookingNumber,
          reason: refundReason,
        }),
      });
      const json = await res.json();
      const data = json.data || json;
      if (res.ok) {
        setRefundQuote(data);
        if (data.quote?.suggestedDeduction) {
          setCustomDeduction(String(data.quote.suggestedDeduction));
        }
      } else {
        setRefundError(data.error || "Failed to calculate refund preview");
      }
    } catch (e: any) {
      setRefundError(e.message || "Failed to load refund preview");
    } finally {
      setIsLoadingQuote(false);
    }
  };

  const handleExecuteRefund = async () => {
    if (!refundBooking) return;
    setRefundError(null);
    setIsSubmittingRefund(true);

    try {
      const amount =
        refundType === "full"
          ? refundQuote?.payment?.remainingRefundable || refundBooking.totalAmountInr
          : Number(refundAmountInput);

      const payload = {
        bookingNumber: refundBooking.bookingNumber,
        amount,
        speed: refundSpeed,
        reason: refundReason,
        deductionAmount: Number(customDeduction) || 0,
        restoreSeats: restoreSeatsChecked,
        seatsToRestore: restoreSeatsChecked ? seatsToRestore : 0,
        adminNotes: refundNotes.trim() || undefined,
        policyApplied: refundQuote?.quote?.tierLabel,
      };

      const res = await fetch("/api/admin/refunds/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      const data = json.data || json;

      if (!res.ok) {
        throw new Error(data.error || "Failed to process refund");
      }

      setRefundSuccess(data);
      await invalidateBookingDomain(queryClient);
      if (activeItem && activeItem.bookingNumber === refundBooking.bookingNumber) {
        setActiveItem((prev) =>
          prev
            ? {
                ...prev,
                status: data.booking?.status || "REFUNDED",
              }
            : null
        );
      }
      toast.success("Refund / Reversal Disbursed", {
        description: `₹${(data.refund?.amount || amount).toLocaleString("en-IN")} refunded · Ref #${data.refund?.refundNumber || refundBooking.bookingNumber}`,
      });
    } catch (e: any) {
      setRefundError(e.message || "Refund failed");
      toast.error("Refund Processing Failed", {
        description: e.message || "Unable to issue refund through gateway.",
      });
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  const handleCancelBooking = async (bookingNumber: string) => {
    if (!confirm(`Are you sure you want to cancel booking ${bookingNumber}? Held seats will be restored to inventory.`)) {
      return;
    }
    setCancelling(true);
    try {
      await api(`/api/admin/bookings/${bookingNumber}`, {
        method: "DELETE",
      });
      await invalidateBookingDomain(queryClient);
      if (activeItem && activeItem.bookingNumber === bookingNumber) {
        setActiveItem((prev) => (prev ? { ...prev, status: "CANCELLED" } : null));
      }
      toast.success("Booking Cancelled & Seats Restored", {
        description: `Booking ${bookingNumber} was cancelled and held seats were restored to inventory.`,
      });
    } catch (e: any) {
      toast.error("Cancellation Failed", {
        description: e.message || "Could not cancel booking.",
      });
    } finally {
      setCancelling(false);
    }
  };

  const filterOptions: FilterOption[] = [
    {
      key: "status",
      label: "Payment Status",
      value: statusFilter,
      onChange: (val) => {
        setStatusFilter(val);
        setPage(1);
      },
      options: [
        { label: "Confirmed", value: "CONFIRMED" },
        { label: "Payment Initiated", value: "PAYMENT_INITIATED" },
        { label: "Pending", value: "PENDING" },
        { label: "Cancelled", value: "CANCELLED" },
        { label: "Refunded", value: "REFUNDED" },
      ],
    },
  ];

  const handleExportCsv = () => {
    setIsExporting(true);
    try {
      const headers = [
        "Booking Number",
        "Guest Name",
        "Guest Phone",
        "Guest Email",
        "Circuit Slug",
        "Pax",
        "Total (INR)",
        "Discount (INR)",
        "Status",
        "Razorpay Order ID",
        "Created At",
      ];
      const rows = bookings.map((b) => [
        b.bookingNumber,
        b.guestName,
        b.guestPhone,
        b.guestEmail,
        b.circuitSlug,
        b.pax,
        b.totalAmountInr,
        b.discountInr,
        b.status,
        b.orderId || "",
        new Date(b.createdAt).toISOString(),
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `onex-bookings-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Manifest Exported", {
        description: `Exported ${rows.length} booking records to CSV.`,
      });
    } catch (e: any) {
      toast.error("Export Failed", {
        description: e.message || "Failed to generate CSV export.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const columns: Column<BookingItem>[] = [
    {
      key: "bookingNumber",
      header: "Booking #",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-[family-name:var(--font-mono)] font-bold text-slate-900 tracking-wider">
            {row.bookingNumber}
          </span>
          <p className="text-[0.6875rem] text-slate-400 font-mono">
            {new Date(row.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            })}
          </p>
        </div>
      ),
    },
    {
      key: "guestName",
      header: "Guest Contact",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.guestName}</p>
          <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] text-slate-500">
            {row.guestPhone}
          </p>
        </div>
      ),
    },
    {
      key: "circuitSlug",
      header: "Circuit & Seats",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800 capitalize">
            {row.circuitSlug.replace(/-/g, " ")}
          </p>
          <span className="rounded bg-slate-100 px-1.5 py-0.2 font-[family-name:var(--font-mono)] text-[0.625rem] font-bold text-slate-600">
            {row.pax} seat{row.pax > 1 ? "s" : ""}
          </span>
        </div>
      ),
    },
    {
      key: "totalAmountInr",
      header: "Amount (INR)",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-[family-name:var(--font-mono)] font-bold text-slate-900 text-sm">
            {rupees(row.totalAmountInr)}
          </span>
          {row.discountInr > 0 && (
            <p className="text-[0.625rem] text-emerald-600 font-mono">
              -{rupees(row.discountInr)} disc.
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => {
        const colors: Record<string, string> = {
          CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
          PAYMENT_INITIATED: "bg-amber-50 text-amber-700 border-amber-200",
          PENDING: "bg-slate-100 text-slate-700 border-slate-200",
          CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
        };
        return (
          <span
            className={`inline-block rounded-md border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[0.6875rem] font-semibold uppercase ${
              colors[row.status] || "bg-slate-100 text-slate-600"
            }`}
          >
            {row.status}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Reservations & Bookings</h1>
          <p className="text-xs text-slate-500">
            Confirmed guest allocations, payment reconciliations, and seat hold management.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60"
        >
          {isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* Filter Toolbar */}
      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search by booking #, guest name, circuit, phone…"
        filters={filterOptions}
        onResetFilters={() => {
          setSearchQuery("");
          setStatusFilter("all");
          setPage(1);
        }}
        onExportCsv={handleExportCsv}
        isExporting={isExporting}
      />

      {/* Data Table */}
      <CrmDataTable
        columns={columns}
        data={bookings}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No bookings found matching criteria."
        onRowClick={(row) => setActiveItem(row)}
        selectable={true}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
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

      {/* Slide-Over Drawer */}
      <CrmSlideOver
        isOpen={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.bookingNumber || "Reservation"}
        subtitle={activeItem?.circuitSlug ? `Circuit: ${activeItem.circuitSlug}` : undefined}
        badge={
          activeItem?.status ? (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[0.6875rem] font-bold uppercase text-slate-700">
              {activeItem.status}
            </span>
          ) : undefined
        }
        footer={
          activeItem && activeItem.status !== "CANCELLED" && activeItem.status !== "REFUNDED" ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenRefundModal(activeItem)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition shadow-2xs"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M3 10h10a5 5 0 0 1 5 5v2" />
                  <polyline points="7 6 3 10 7 14" />
                </svg>
                Issue Refund / Reversal
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => handleCancelBooking(activeItem.bookingNumber)}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                {cancelling ? "Restoring seats…" : "Cancel & Restore Seats"}
              </button>
            </div>
          ) : undefined
        }
      >
        {activeItem && (
          <div className="space-y-6 text-xs text-slate-700">
            {/* Financial Summary */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Transaction Total
              </span>
              <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-slate-900">
                {rupees(activeItem.totalAmountInr)}
              </p>
              {activeItem.discountInr > 0 && (
                <p className="text-xs text-emerald-600 mt-1 font-mono">
                  Applied discount: {rupees(activeItem.discountInr)}
                </p>
              )}
            </div>

            {/* Guest Details */}
            <div className="space-y-3">
              <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">
                Guest Information
              </h4>
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 p-4">
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Lead Guest</span>
                  <p className="font-semibold text-slate-900 text-sm mt-0.5">{activeItem.guestName}</p>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Seat Allocation</span>
                  <p className="font-[family-name:var(--font-mono)] font-semibold text-slate-900 text-sm mt-0.5">
                    {activeItem.pax} Pax
                  </p>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Phone</span>
                  <p className="font-[family-name:var(--font-mono)] font-semibold text-slate-900 mt-0.5">
                    {activeItem.guestPhone}
                  </p>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Email</span>
                  <p className="font-medium text-slate-900 mt-0.5 truncate">{activeItem.guestEmail}</p>
                </div>
              </div>
            </div>

            {/* Reconciliation Reference IDs */}
            <div className="space-y-3">
              <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">
                Payment & Ledger Reconciliation
              </h4>
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2 font-[family-name:var(--font-mono)] text-xs">
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">Razorpay Order ID:</span>
                  <span className="font-semibold text-slate-900">{activeItem.orderId || "—"}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">Payment ID:</span>
                  <span className="font-semibold text-slate-900">{activeItem.paymentId || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Attributed Scout:</span>
                  <span className="font-semibold text-indigo-600">
                    {activeItem.scout ? `${activeItem.scout.name} (${activeItem.scout.code})` : "Direct Organic"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </CrmSlideOver>

      {/* Issue Refund Modal */}
      {isRefundModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Issue Refund: {refundBooking?.bookingNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Direct Razorpay API disbursement & seat restoration
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRefundModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                ✕
              </button>
            </div>

            {/* Success State */}
            {refundSuccess ? (
              <div className="space-y-4 py-2">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <svg className="h-5 w-5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Refund Disbursed Successfully!
                  </div>
                  <div className="text-xs text-emerald-900 space-y-1 font-mono">
                    <p>Refund Number: <span className="font-bold">{refundSuccess.refund?.refundNumber}</span></p>
                    <p>Gateway ID: <span className="font-bold">{refundSuccess.refund?.gatewayRefundId}</span></p>
                    <p>Amount: <span className="font-bold">₹{refundSuccess.refund?.amount?.toLocaleString("en-IN")}</span></p>
                    <p>Bank ARN: <span className="font-bold">{refundSuccess.refund?.arn || "Pending Acquirer Issue"}</span></p>
                    <p>Booking Status: <span className="font-bold uppercase">{refundSuccess.booking?.status}</span></p>
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRefundModalOpen(false);
                      setRefundSuccess(null);
                    }}
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Error Banner */}
                {refundError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                    {refundError}
                  </div>
                )}

                {/* Loading Quote Skeleton */}
                {isLoadingQuote ? (
                  <div className="p-6 text-center space-y-2">
                    <Spinner size={20} className="mx-auto text-slate-500" />
                    <p className="text-xs text-slate-500">Calculating cancellation policy & gateway balance…</p>
                  </div>
                ) : (
                  <>
                    {/* Policy / Balance Notice */}
                    {refundQuote && (
                      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
                        <div className="flex justify-between font-medium">
                          <span className="text-slate-500">Remaining Refundable:</span>
                          <span className="font-mono font-bold text-slate-900">
                            ₹{refundQuote.payment?.remainingRefundable?.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Policy Tier:</span>
                          <span className="text-indigo-600 font-semibold">
                            {refundQuote.quote?.tierLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                          {refundQuote.quote?.policyNotes}
                        </p>
                      </div>
                    )}

                    {/* Refund Type Selector */}
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Refund Scope
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRefundType("full")}
                          className={`p-2.5 rounded-lg border text-xs font-medium text-left transition ${
                            refundType === "full"
                              ? "border-emerald-600 bg-emerald-50/50 text-emerald-900 ring-1 ring-emerald-600"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="font-semibold block">Full Cancellation</span>
                          <span className="text-[11px] text-slate-500">
                            Full remaining balance
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRefundType("partial")}
                          className={`p-2.5 rounded-lg border text-xs font-medium text-left transition ${
                            refundType === "partial"
                              ? "border-emerald-600 bg-emerald-50/50 text-emerald-900 ring-1 ring-emerald-600"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="font-semibold block">Partial Reversal</span>
                          <span className="text-[11px] text-slate-500">
                            Custom amount or fee
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Partial Amount Input */}
                    {refundType === "partial" && (
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                          Amount to Disburse (INR)
                        </label>
                        <input
                          type="number"
                          value={refundAmountInput}
                          onChange={(e) => setRefundAmountInput(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-semibold focus:outline-hidden focus:ring-2 focus:ring-slate-900"
                          placeholder="e.g. 50000"
                        />
                      </div>
                    )}

                    {/* Disbursement Speed */}
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Disbursement Speed
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRefundSpeed("optimum")}
                          className={`p-2 rounded-lg border text-xs font-medium transition ${
                            refundSpeed === "optimum"
                              ? "border-slate-900 bg-slate-50 text-slate-900 ring-1 ring-slate-900"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          Instant (UPI/IMPS)
                        </button>
                        <button
                          type="button"
                          onClick={() => setRefundSpeed("normal")}
                          className={`p-2 rounded-lg border text-xs font-medium transition ${
                            refundSpeed === "normal"
                              ? "border-slate-900 bg-slate-50 text-slate-900 ring-1 ring-slate-900"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          Standard Banking (5–7d)
                        </button>
                      </div>
                    </div>

                    {/* Reason Dropdown */}
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Reason for Cancellation
                      </label>
                      <select
                        value={refundReason}
                        onChange={(e) => setRefundReason(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-slate-900"
                      >
                        <option value="GUEST_CANCELLATION">Guest Initiated Cancellation</option>
                        <option value="EXPEDITION_RESCHEDULED">Expedition Rescheduled by Operator</option>
                        <option value="FORCE_MAJEURE">Force Majeure / Weather Disruption</option>
                        <option value="MEDICAL_EMERGENCY">Medical Emergency</option>
                        <option value="SEAT_ADJUSTMENT">Seat Adjustment / Headcount Reduction</option>
                        <option value="OPERATOR_GOODWILL">Operator Courtesy & Service Recovery</option>
                        <option value="DUPLICATE_PAYMENT">Duplicate Payment</option>
                        <option value="OTHER">Other / Custom</option>
                      </select>
                    </div>

                    {/* Seat Restoration */}
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={restoreSeatsChecked}
                          onChange={(e) => setRestoreSeatsChecked(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-slate-900"
                        />
                        Restore seats back to circuit inventory
                      </label>
                      {restoreSeatsChecked && (
                        <div className="flex items-center gap-2 pl-6">
                          <span className="text-[11px] text-slate-500">Seats to restore:</span>
                          <input
                            type="number"
                            min="1"
                            max={refundBooking?.pax || 12}
                            value={seatsToRestore}
                            onChange={(e) => setSeatsToRestore(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-16 px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                          />
                        </div>
                      )}
                    </div>

                    {/* Concierge Notes */}
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Internal Notes / Reason Justification
                      </label>
                      <textarea
                        rows={2}
                        value={refundNotes}
                        onChange={(e) => setRefundNotes(e.target.value)}
                        placeholder="Internal notes (optional)…"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-hidden focus:ring-2 focus:ring-slate-900"
                      />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsRefundModalOpen(false)}
                        className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSubmittingRefund}
                        onClick={handleExecuteRefund}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition shadow-xs disabled:opacity-50"
                      >
                        {isSubmittingRefund ? <Spinner size={13} className="text-white" /> : null}
                        Issue Refund
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
