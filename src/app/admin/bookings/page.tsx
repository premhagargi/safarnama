"use client";

import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateBookingDomain } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { BookingDrawer } from "@/components/admin/bookings/BookingDrawer";
import { RefundModal } from "@/components/admin/bookings/RefundModal";
import { CancelBookingModal } from "@/components/admin/bookings/CancelBookingModal";
import type { BookingItem } from "@/components/admin/bookings/types";
import { toast } from "sonner";

interface RawBookingRecord {
  id?: string;
  bookingNumber: string;
  guestName?: string;
  leadName?: string;
  guestEmail?: string;
  leadEmail?: string;
  guestPhone?: string;
  leadPhone?: string;
  circuitSlug?: string;
  package?: { slug?: string };
  pax?: number;
  travellers?: number;
  totalAmountInr?: number;
  totalAmount?: number;
  discountInr?: number;
  status?: BookingItem["status"];
  paymentId?: string | null;
  orderId?: string | null;
  payments?: Array<{ gatewayPaymentId?: string | null; gatewayOrderId?: string | null }>;
  createdAt?: string;
  scout?: { name: string; code: string } | null;
}

export default function AdminBookingsPage() {
  const { me } = useSession();
  const queryClient = useQueryClient();

  const {
    page,
    pageSize,
    searchInput,
    debouncedSearch,
    filters,
    setSearchQuery,
    setFilter,
    setPage,
    setPageSize,
    resetFilters,
  } = useListFilters({
    defaultFilters: { status: "all" },
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeItem, setActiveItem] = useState<BookingItem | null>(null);
  const [refundBooking, setRefundBooking] = useState<BookingItem | null>(null);
  const [cancelBooking, setCancelBooking] = useState<BookingItem | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const { data: bookingsResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.bookings({
      page,
      limit: pageSize,
      status: filters.status !== "all" ? filters.status : undefined,
      q: debouncedSearch || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (filters.status && filters.status !== "all") sp.set("status", filters.status);
      if (debouncedSearch) sp.set("q", debouncedSearch);
      return await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        bookings?: RawBookingRecord[];
        items?: RawBookingRecord[];
      }>(`/api/admin/bookings?${sp.toString()}`);
    },
    enabled: !!me && (me.role === "ADMIN" || me.role === "SUPER_ADMIN"),
    placeholderData: keepPreviousData,
  });

  const bookings: BookingItem[] = useMemo(() => {
    const rawList = bookingsResponse?.bookings || bookingsResponse?.items || [];
    return rawList.map((b) => ({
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
  }, [bookingsResponse]);

  const totalRecords = bookingsResponse?.total ?? bookings.length;
  const totalPages = bookingsResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  const filterOptions: FilterOption[] = [
    {
      key: "status",
      label: "Status",
      value: filters.status,
      onChange: (val) => setFilter("status", val),
      options: [
        { label: "Confirmed", value: "CONFIRMED" },
        { label: "Payment Processing", value: "PAYMENT_INITIATED" },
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate CSV export.";
      toast.error("Export Failed", { description: msg });
    } finally {
      setIsExporting(false);
    }
  };

  const columns: Column<BookingItem>[] = [
    {
      key: "bookingNumber",
      header: "Booking #",
      render: (row) => (
        <div>
          <span className="font-[family-name:var(--font-mono)] font-bold text-slate-900">
            {row.bookingNumber}
          </span>
          <p className="text-[0.6875rem] text-slate-400 mt-0.5">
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
      header: "Guest contact",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.guestName}</p>
          <p className="text-[0.6875rem] text-slate-500">{row.guestPhone}</p>
        </div>
      ),
    },
    {
      key: "circuitSlug",
      header: "Circuit & seats",
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800 capitalize">
            {row.circuitSlug.replace(/-/g, " ")}
          </p>
          <span className="inline-block mt-0.5 rounded-[var(--radius-control)] bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-600">
            {row.pax} seat{row.pax > 1 ? "s" : ""}
          </span>
        </div>
      ),
    },
    {
      key: "totalAmountInr",
      header: "Amount (INR)",
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900 text-sm">
            {rupees(row.totalAmountInr)}
          </span>
          {row.discountInr > 0 && (
            <p className="text-[0.6875rem] text-emerald-700">
              -{rupees(row.discountInr)} disc.
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Reservations &amp; Bookings</h1>
          <p className="text-xs text-slate-500">
            Confirmed guest allocations, payment reconciliations, and seat hold management.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60 cursor-pointer"
        >
          {isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* Filter Toolbar */}
      <CrmFilterBar
        searchQuery={searchInput}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by booking #, guest name, circuit, phone…"
        filters={filterOptions}
        onResetFilters={resetFilters}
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
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
      />

      {/* Slide-Over Drawer */}
      <BookingDrawer
        booking={activeItem}
        onClose={() => setActiveItem(null)}
        onOpenRefund={(booking) => setRefundBooking(booking)}
        onOpenCancel={(booking) => setCancelBooking(booking)}
      />

      {/* Issue Refund Modal */}
      <RefundModal
        booking={refundBooking}
        onClose={() => setRefundBooking(null)}
        onRefundCompleted={async (newStatus, summary) => {
          await invalidateBookingDomain(queryClient);
          if (activeItem && refundBooking && activeItem.bookingNumber === refundBooking.bookingNumber) {
            setActiveItem((prev) => (prev ? { ...prev, status: newStatus } : null));
          }
          toast.success("Refund / Reversal Disbursed", {
            description: `₹${summary.amount.toLocaleString("en-IN")} refunded · Ref #${summary.refundNumber || refundBooking?.bookingNumber}`,
          });
        }}
      />

      {/* Cancel Booking Confirmation Modal */}
      <CancelBookingModal
        booking={cancelBooking}
        onClose={() => setCancelBooking(null)}
        onCancelled={async (bookingNumber) => {
          await invalidateBookingDomain(queryClient);
          if (activeItem && activeItem.bookingNumber === bookingNumber) {
            setActiveItem((prev) => (prev ? { ...prev, status: "CANCELLED" } : null));
          }
          toast.success("Booking Cancelled & Seats Restored", {
            description: `Booking ${bookingNumber} was cancelled and held seats were restored to inventory.`,
          });
        }}
      />
    </div>
  );
}
