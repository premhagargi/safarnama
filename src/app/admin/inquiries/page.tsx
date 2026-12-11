"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateInquiryDomain } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { displayKindLabel, getStatusMeta } from "@/lib/admin/status";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";

type InquiryStatus = "NEW" | "CONTACTED" | "APPROVED" | "DECLINED" | "ARCHIVED";

interface InquiryItem {
  id: string;
  kind: string;
  name: string;
  phone: string | null;
  email: string | null;
  status: InquiryStatus;
  notes: string | null;
  payload: Record<string, unknown>;
  scout?: { name: string; code: string } | null;
  createdAt: string;
}

export default function AdminInquiriesPage() {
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
    defaultFilters: { status: "all", kind: "all" },
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeItem, setActiveItem] = useState<InquiryItem | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const { data: inquiriesResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.inquiries({
      page,
      limit: pageSize,
      kind: filters.kind !== "all" ? filters.kind : undefined,
      status: filters.status !== "all" ? filters.status : undefined,
      q: debouncedSearch || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (filters.kind !== "all") sp.set("kind", filters.kind);
      if (filters.status !== "all") sp.set("status", filters.status);
      if (debouncedSearch) sp.set("q", debouncedSearch);
      return await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        inquiries?: InquiryItem[];
        items?: InquiryItem[];
      }>(`/api/admin/inquiries?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const inquiries = inquiriesResponse?.inquiries || inquiriesResponse?.items || [];
  const totalRecords = inquiriesResponse?.total ?? inquiries.length;
  const totalPages = inquiriesResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  const handleUpdateStatus = async (id: string, newStatus: InquiryStatus) => {
    setIsUpdatingStatus(true);
    try {
      await api(`/api/admin/inquiries/${id}`, {
        method: "PATCH",
        body: { status: newStatus },
      });
      await invalidateInquiryDomain(queryClient);
      if (activeItem && activeItem.id === id) {
        setActiveItem((prev) => (prev ? { ...prev, status: newStatus } : null));
      }
      toast.success("Inquiry Status Updated", {
        description: `Lead status changed to ${getStatusMeta(newStatus).label}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update inquiry status.";
      toast.error("Status Update Failed", { description: msg });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const filterOptions: FilterOption[] = [
    {
      key: "status",
      label: "Status",
      value: filters.status,
      onChange: (val) => setFilter("status", val),
      options: [
        { label: "New", value: "NEW" },
        { label: "Contacted", value: "CONTACTED" },
        { label: "Approved", value: "APPROVED" },
        { label: "Declined", value: "DECLINED" },
        { label: "Archived", value: "ARCHIVED" },
      ],
    },
    {
      key: "kind",
      label: "Type",
      value: filters.kind,
      onChange: (val) => setFilter("kind", val),
      options: [
        { label: "Lead", value: "LEAD" },
        { label: "Trip Inquiry", value: "TRIP" },
        { label: "Partner", value: "PARTNER" },
        { label: "Scout Application", value: "SCOUT" },
      ],
    },
  ];

  const handleExportCsv = () => {
    setIsExporting(true);
    try {
      const headers = ["ID", "Name", "Phone", "Email", "Kind", "Status", "Wishlist", "City", "Date"];
      const rows = inquiries.map((inq) => [
        inq.id,
        inq.name,
        inq.phone || "",
        inq.email || "",
        inq.kind,
        inq.status,
        String(inq.payload?.destinationWishlist || inq.payload?.circuit || ""),
        String(inq.payload?.city || ""),
        new Date(inq.createdAt).toISOString(),
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `onex-inquiries-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsExporting(false);
    }
  };

  const columns: Column<InquiryItem>[] = [
    {
      key: "name",
      header: "Lead contact",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="rounded-[var(--radius-control)] bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-600">
              {displayKindLabel(row.kind)}
            </span>
            {row.scout && (
              <span className="text-[0.6875rem] text-brand-crimson font-[family-name:var(--font-mono)]">
                via {row.scout.code}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone / WhatsApp",
      render: (row) => {
        if (!row.phone) {
          return <p className="text-xs text-slate-400">Not given</p>;
        }
        const cleanPhone = row.phone.replace(/[^0-9]/g, "");
        return (
          <div>
            <p className="text-xs text-slate-800">{row.phone}</p>
            <a
              href={`https://wa.me/${cleanPhone}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-emerald-700 hover:underline"
            >
              <span>WhatsApp</span>
              <Icon name="arrow" size={11} strokeWidth={2} />
            </a>
          </div>
        );
      },
    },
    {
      key: "details",
      header: "Interest & location",
      render: (row) => {
        const wishlist = String(
          row.payload?.destinationWishlist || row.payload?.circuit || "General Inquiry"
        );
        const city = row.payload?.city ? String(row.payload.city) : "";
        const style = row.payload?.travelStyle ? String(row.payload.travelStyle) : "";
        return (
          <div className="max-w-[220px] truncate">
            <p className="text-xs text-slate-800 truncate font-medium">{wishlist}</p>
            <p className="text-[0.6875rem] text-slate-500 truncate">
              {city ? `City: ${city}` : ""}
              {style ? `${city ? " · " : ""}${style}` : ""}
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "createdAt",
      header: "Received",
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {new Date(row.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Leads &amp; Inquiries</h1>
          <p className="text-xs text-slate-500">
            Intake from Club invitation requests, tour booking questions, and traveller inquiries.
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
        </div>
      </div>

      {/* Filter Toolbar */}
      <CrmFilterBar
        searchQuery={searchInput}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Filter by name, phone, wishlist, notes…"
        filters={filterOptions}
        onResetFilters={resetFilters}
        onExportCsv={handleExportCsv}
        isExporting={isExporting}
      />

      {/* Data Table */}
      <CrmDataTable
        columns={columns}
        data={inquiries}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No inquiries found matching your filters."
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

      {/* Slide-Over Record Inspector Drawer */}
      <CrmSlideOver
        isOpen={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.name || "Inquiry Details"}
        subtitle={activeItem?.id ? `ID: ${activeItem.id}` : undefined}
        badge={activeItem?.status ? <StatusBadge status={activeItem.status} /> : undefined}
      >
        {activeItem && (
          <div className="space-y-6 text-xs text-slate-700">
            {/* Quick Status Updater */}
            <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50 p-4">
              <label className="text-xs font-semibold text-slate-600 block mb-2">
                Pipeline lifecycle stage
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(["NEW", "CONTACTED", "APPROVED", "DECLINED", "ARCHIVED"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={isUpdatingStatus || activeItem.status === st}
                    onClick={() => handleUpdateStatus(activeItem.id, st)}
                    className={`rounded-[var(--radius-control)] px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      activeItem.status === st
                        ? "bg-brand-crimson text-white shadow-2xs"
                        : "bg-white border border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {getStatusMeta(st).label}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact Details */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500">
                Contact information
              </h4>
              <div className="grid grid-cols-2 gap-4 rounded-[var(--radius-modal)] border border-slate-200 p-4">
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Full name</span>
                  <p className="font-semibold text-slate-900 text-sm mt-0.5">{activeItem.name}</p>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Phone</span>
                  <p className="font-semibold text-slate-900 text-sm mt-0.5">
                    {activeItem.phone || "Not given"}
                  </p>
                  {activeItem.phone && (
                    <a
                      href={`https://wa.me/${activeItem.phone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 mt-1 text-[0.6875rem] font-semibold text-emerald-700 hover:underline"
                    >
                      <span>Open WhatsApp chat</span>
                      <Icon name="external" size={11} strokeWidth={2} />
                    </a>
                  )}
                </div>
                {activeItem.email && (
                  <div className="col-span-2">
                    <span className="text-[0.6875rem] text-slate-400 block">Email address</span>
                    <a
                      href={`mailto:${activeItem.email}`}
                      className="font-medium text-brand-crimson hover:underline mt-0.5 block"
                    >
                      {activeItem.email}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Payload Data */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500">
                Form submission payload
              </h4>
              <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50/50 p-4 space-y-2.5 text-xs">
                {Object.entries(activeItem.payload || {}).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-start justify-between gap-4 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0"
                  >
                    <span className="text-slate-500 capitalize">{k}:</span>
                    <span className="font-semibold text-slate-900 text-right">{String(v ?? "—")}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Timestamps */}
            <div className="rounded-[var(--radius-control)] border border-slate-100 p-3 text-[0.6875rem] text-slate-400">
              Created at: {new Date(activeItem.createdAt).toLocaleString("en-IN")}
            </div>
          </div>
        )}
      </CrmSlideOver>
    </div>
  );
}
