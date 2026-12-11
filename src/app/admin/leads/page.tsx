"use client";

import React, { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar } from "@/components/admin/crm/CrmFilterBar";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";

interface ExplorerLead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  wishlist: string | null;
  travelStyle: string | null;
  budget: string | null;
  groupSize: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

export default function AdminExplorerLeadsPage() {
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

  const [activeItem, setActiveItem] = useState<ExplorerLead | null>(null);

  const { data: leadsResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.submissions({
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
        items?: ExplorerLead[];
        submissions?: ExplorerLead[];
      }>(`/api/admin/submissions?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const leads = leadsResponse?.items || leadsResponse?.submissions || [];
  const totalRecords = leadsResponse?.total ?? leads.length;
  const totalPages = leadsResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  const handleExportCsv = () => {
    toast.success("Downloading Leads CSV", {
      description: "Generating explorer submissions export…",
    });
    window.location.href = "/api/admin/submissions/export";
  };

  const columns: Column<ExplorerLead>[] = [
    {
      key: "name",
      header: "Explorer name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-[0.6875rem] text-slate-500">{row.phone}</p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Origin city",
      render: (row) => (
        <span className="font-medium text-slate-800 capitalize">
          {row.city || String(row.payload?.city || "—")}
        </span>
      ),
    },
    {
      key: "wishlist",
      header: "Dream circuit & style",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800 text-xs truncate max-w-[200px]">
            {row.wishlist ||
              String(row.payload?.destinationWishlist || row.payload?.circuit || "General Interest")}
          </p>
          <p className="text-[0.6875rem] text-slate-500 truncate">
            {row.travelStyle || String(row.payload?.travelStyle || "Slow Travel")}
          </p>
        </div>
      ),
    },
    {
      key: "groupSize",
      header: "Party size",
      render: (row) => (
        <span className="rounded-[var(--radius-control)] bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-700">
          {row.groupSize || String(row.payload?.partySize || "Solo / Pair")}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Submitted",
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {new Date(row.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          })}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Explorer Profiles</h1>
          <p className="text-xs text-slate-500">
            High-intent traveller preferences, destination wishlists, and travel style archives.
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

      <CrmFilterBar
        searchQuery={searchInput}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Filter explorer profiles by name, phone, city, circuit…"
        onResetFilters={resetFilters}
        onExportCsv={handleExportCsv}
        isExporting={false}
      />

      <CrmDataTable
        columns={columns}
        data={leads}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No explorer profiles found."
        onRowClick={(row) => setActiveItem(row)}
        serverPagination={{
          page,
          pageSize,
          total: totalRecords,
          totalPages,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
      />

      <CrmSlideOver
        isOpen={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.name || "Explorer Profile"}
        subtitle={activeItem?.id ? `Submission ID: ${activeItem.id}` : undefined}
      >
        {activeItem && (
          <div className="space-y-6 text-xs text-slate-700">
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
                    {activeItem.phone}
                  </p>
                  <a
                    href={`https://wa.me/${activeItem.phone.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 mt-1 text-[0.6875rem] font-semibold text-emerald-700 hover:underline"
                  >
                    <span>Open WhatsApp chat</span>
                    <Icon name="external" size={11} strokeWidth={2} />
                  </a>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500">
                Detailed travel preferences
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
          </div>
        )}
      </CrmSlideOver>
    </div>
  );
}
