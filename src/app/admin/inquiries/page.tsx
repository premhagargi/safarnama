"use client";

import React, { useState, useMemo } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateInquiryDomain } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";

interface InquiryItem {
  id: string;
  kind: string;
  name: string;
  phone: string | null;
  email: string | null;
  status: "NEW" | "CONTACTED" | "APPROVED" | "DECLINED" | "ARCHIVED";
  notes: string | null;
  payload: Record<string, any>;
  scout?: { name: string; code: string } | null;
  createdAt: string;
}

export default function AdminInquiriesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeItem, setActiveItem] = useState<InquiryItem | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const { data: inquiriesResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.inquiries({
      page,
      limit: pageSize,
      kind: kindFilter !== "all" ? kindFilter : undefined,
      status: statusFilter !== "all" ? statusFilter : undefined,
      q: searchQuery.trim() || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (kindFilter && kindFilter !== "all") sp.set("kind", kindFilter);
      if (statusFilter && statusFilter !== "all") sp.set("status", statusFilter);
      if (searchQuery.trim()) sp.set("q", searchQuery.trim());
      const res = await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        inquiries?: InquiryItem[];
        items?: InquiryItem[];
      }>(`/api/admin/inquiries?${sp.toString()}`);
      return res;
    },
    placeholderData: keepPreviousData,
  });

  const inquiries = inquiriesResponse?.inquiries || inquiriesResponse?.items || [];
  const totalRecords = inquiriesResponse?.total ?? inquiries.length;
  const totalPages = inquiriesResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  // Update Status API call
  const handleUpdateStatus = async (id: string, newStatus: string) => {
    setIsUpdatingStatus(true);
    try {
      await api(`/api/admin/inquiries/${id}`, {
        method: "PATCH",
        body: { status: newStatus },
      });
      await invalidateInquiryDomain(queryClient);
      if (activeItem && activeItem.id === id) {
        setActiveItem((prev) => (prev ? { ...prev, status: newStatus as any } : null));
      }
      toast.success("Inquiry Status Updated", {
        description: `Lead status changed to ${newStatus}.`,
      });
    } catch (e: any) {
      toast.error("Status Update Failed", {
        description: e.message || "Failed to update inquiry status.",
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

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
      value: kindFilter,
      onChange: (val) => {
        setKindFilter(val);
        setPage(1);
      },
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
        inq.phone,
        inq.email || "",
        inq.kind,
        inq.status,
        inq.payload?.destinationWishlist || inq.payload?.circuit || "",
        inq.payload?.city || "",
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
      header: "Lead Contact",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="rounded bg-slate-100 px-1.5 py-0.2 font-[family-name:var(--font-mono)] text-[0.625rem] font-bold text-slate-600 uppercase">
              {row.kind}
            </span>
            {row.scout && (
              <span className="text-[0.625rem] text-indigo-600 font-mono">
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
      sortable: true,
      render: (row) => {
        if (!row.phone) {
          return <p className="text-xs text-slate-400">Not given</p>;
        }
        const cleanPhone = row.phone.replace(/[^0-9]/g, "");
        return (
          <div>
            <p className="font-[family-name:var(--font-mono)] text-xs text-slate-800">{row.phone}</p>
            <a
              href={`https://wa.me/${cleanPhone}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-emerald-600 hover:text-emerald-700"
            >
              WhatsApp →
            </a>
          </div>
        );
      },
    },
    {
      key: "details",
      header: "Interest & Location",
      render: (row) => (
        <div className="max-w-[220px] truncate">
          <p className="text-xs text-slate-800 truncate font-medium">
            {row.payload?.destinationWishlist || row.payload?.circuit || "General Inquiry"}
          </p>
          <p className="text-[0.6875rem] text-slate-500 truncate">
            {row.payload?.city ? `City: ${row.payload.city}` : ""}
            {row.payload?.travelStyle ? ` · ${row.payload.travelStyle}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => {
        const statusColors: Record<string, string> = {
          NEW: "bg-blue-50 text-blue-700 border-blue-200",
          CONTACTED: "bg-amber-50 text-amber-700 border-amber-200",
          APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
          DECLINED: "bg-rose-50 text-rose-700 border-rose-200",
          ARCHIVED: "bg-slate-100 text-slate-600 border-slate-200",
        };
        return (
          <span
            className={`inline-block rounded-md border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[0.6875rem] font-semibold uppercase ${
              statusColors[row.status] || "bg-slate-100 text-slate-600"
            }`}
          >
            {row.status}
          </span>
        );
      },
    },
    {
      key: "createdAt",
      header: "Received",
      sortable: true,
      render: (row) => (
        <span className="font-[family-name:var(--font-mono)] text-xs text-slate-500 whitespace-nowrap">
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Leads & Inquiries</h1>
          <p className="text-xs text-slate-500">
            Intake from Club invitation requests, tour booking questions, and traveller inquiries.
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
        </div>
      </div>

      {/* Filter Toolbar */}
      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Filter by name, phone, wishlist, notes…"
        filters={filterOptions}
        onResetFilters={() => {
          setSearchQuery("");
          setStatusFilter("all");
          setKindFilter("all");
          setPage(1);
        }}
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
          onPageChange: (p) => setPage(p),
          onPageSizeChange: (s) => {
            setPageSize(s);
            setPage(1);
          },
        }}
      />

      {/* Slide-Over Record Inspector Drawer */}
      <CrmSlideOver
        isOpen={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.name || "Inquiry Details"}
        subtitle={activeItem?.id ? `ID: ${activeItem.id}` : undefined}
        badge={
          activeItem?.status ? (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[0.6875rem] font-bold uppercase text-slate-700">
              {activeItem.status}
            </span>
          ) : undefined
        }
      >
        {activeItem && (
          <div className="space-y-6 text-xs text-slate-700">
            {/* Quick Status Updater */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Pipeline Lifecycle Stage
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(["NEW", "CONTACTED", "APPROVED", "DECLINED", "ARCHIVED"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={isUpdatingStatus || activeItem.status === st}
                    onClick={() => handleUpdateStatus(activeItem.id, st)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase transition-all ${
                      activeItem.status === st
                        ? "bg-indigo-600 text-white shadow-2xs"
                        : "bg-white border border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact Details */}
            <div className="space-y-3">
              <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">
                Contact Information
              </h4>
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 p-4">
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Full Name</span>
                  <p className="font-semibold text-slate-900 text-sm mt-0.5">{activeItem.name}</p>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block">Phone</span>
                  <p className="font-[family-name:var(--font-mono)] font-semibold text-slate-900 text-sm mt-0.5">
                    {activeItem.phone || "Not given"}
                  </p>
                  {activeItem.phone && (
                    <a
                      href={`https://wa.me/${activeItem.phone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block mt-1 text-[0.6875rem] font-semibold text-emerald-600 hover:underline"
                    >
                      Open WhatsApp Chat ↗
                    </a>
                  )}
                </div>
                {activeItem.email && (
                  <div className="col-span-2">
                    <span className="text-[0.6875rem] text-slate-400 block">Email Address</span>
                    <a
                      href={`mailto:${activeItem.email}`}
                      className="font-medium text-indigo-600 hover:underline mt-0.5 block"
                    >
                      {activeItem.email}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Payload Data */}
            <div className="space-y-3">
              <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">
                Form Submission Payload
              </h4>
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2.5 font-[family-name:var(--font-mono)] text-xs">
                {Object.entries(activeItem.payload || {}).map(([k, v]) => (
                  <div key={k} className="flex items-start justify-between gap-4 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                    <span className="text-slate-500 capitalize">{k}:</span>
                    <span className="font-semibold text-slate-900 text-right">{String(v ?? "—")}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Timestamps */}
            <div className="rounded-lg border border-slate-100 p-3 text-[0.6875rem] text-slate-400 font-mono">
              Created at: {new Date(activeItem.createdAt).toLocaleString("en-IN")}
            </div>
          </div>
        )}
      </CrmSlideOver>
    </div>
  );
}
