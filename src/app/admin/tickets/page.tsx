"use client";

import React, { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { displayCategoryLabel } from "@/lib/admin/status";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { TicketDrawer } from "@/components/admin/tickets/TicketDrawer";
import { GuestInspectorModal } from "@/components/admin/tickets/GuestInspectorModal";
import type { TicketSummaryItem } from "@/components/admin/tickets/types";
import { Icon } from "@/components/ui/Icon";

export default function AdminTicketsPage() {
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
    defaultFilters: { status: "all", priority: "all" },
  });

  const [selectedTicketNumber, setSelectedTicketNumber] = useState<string | null>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);

  const { data: ticketsResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.tickets({
      page,
      limit: pageSize,
      status: filters.status !== "all" ? filters.status : undefined,
      priority: filters.priority !== "all" ? filters.priority : undefined,
      q: debouncedSearch || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (filters.status !== "all") sp.set("status", filters.status);
      if (filters.priority !== "all") sp.set("priority", filters.priority);
      if (debouncedSearch) sp.set("q", debouncedSearch);
      return await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        tickets?: TicketSummaryItem[];
        items?: TicketSummaryItem[];
      }>(`/api/admin/tickets?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const tickets: TicketSummaryItem[] = ticketsResponse?.tickets || ticketsResponse?.items || [];
  const totalRecords = ticketsResponse?.total ?? tickets.length;
  const totalPages = ticketsResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  const filterOptions: FilterOption[] = [
    {
      key: "status",
      label: "Status",
      value: filters.status,
      onChange: (val) => setFilter("status", val),
      options: [
        { label: "Open", value: "OPEN" },
        { label: "In Progress", value: "IN_PROGRESS" },
        { label: "Waiting on Customer", value: "WAITING_ON_CUSTOMER" },
        { label: "Resolved", value: "RESOLVED" },
        { label: "Closed", value: "CLOSED" },
      ],
    },
    {
      key: "priority",
      label: "Priority",
      value: filters.priority,
      onChange: (val) => setFilter("priority", val),
      options: [
        { label: "Urgent", value: "URGENT" },
        { label: "High", value: "HIGH" },
        { label: "Medium", value: "MEDIUM" },
        { label: "Low", value: "LOW" },
      ],
    },
  ];

  const columns: Column<TicketSummaryItem>[] = [
    {
      key: "ticketNumber",
      header: "Ticket #",
      render: (row) => (
        <div>
          <span className="font-[family-name:var(--font-mono)] font-bold text-slate-900 text-xs">
            {row.ticketNumber}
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
      key: "subject",
      header: "Subject & guest",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 text-xs truncate max-w-[240px]">
            {row.subject}
          </p>
          <p className="text-[0.6875rem] text-slate-500 truncate max-w-[220px]">
            {row.customerName} ({row.customerEmail})
          </p>
        </div>
      ),
    },
    {
      key: "bookingNumber",
      header: "Linked booking",
      render: (row) =>
        row.bookingNumber ? (
          <div>
            <span className="rounded-[var(--radius-control)] bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold text-slate-800">
              {row.bookingNumber}
            </span>
            {row.bookingTripName && (
              <p className="text-[0.6875rem] text-slate-400 truncate max-w-[150px] mt-0.5">
                {row.bookingTripName}
              </p>
            )}
          </div>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        ),
    },
    {
      key: "category",
      header: "Category",
      render: (row) => (
        <span className="rounded-[var(--radius-control)] bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-700">
          {displayCategoryLabel(row.category)}
        </span>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      render: (row) => <StatusBadge status={row.priority} />,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Support Desk</h1>
          <p className="text-xs text-slate-500">
            Guest assistance dispatch, itinerary modification tickets, and live payment/refund reconciliation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsInspectorOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-brand-crimson/30 bg-brand-crimson/5 px-3 text-xs font-semibold text-brand-crimson hover:bg-brand-crimson/10 shadow-2xs cursor-pointer"
          >
            <Icon name="search" size={14} />
            <span>360° Guest &amp; Refund Inspector</span>
          </button>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer disabled:opacity-60"
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <CrmFilterBar
        searchQuery={searchInput}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Filter tickets by number, subject, user email, booking reference…"
        filters={filterOptions}
        onResetFilters={resetFilters}
      />

      <CrmDataTable
        columns={columns}
        data={tickets}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No support tickets found matching the selected filters."
        onRowClick={(row) => setSelectedTicketNumber(row.ticketNumber)}
        serverPagination={{
          page,
          pageSize,
          total: totalRecords,
          totalPages,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
      />

      {/* Slide-over Ticket Thread Drawer */}
      <TicketDrawer
        ticketNumber={selectedTicketNumber}
        onClose={() => setSelectedTicketNumber(null)}
      />

      {/* 360° Guest & Status Inspector Modal */}
      <GuestInspectorModal
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
      />
    </div>
  );
}
