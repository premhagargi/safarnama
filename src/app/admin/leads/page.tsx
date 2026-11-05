"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { api } from "@/lib/client-api";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar } from "@/components/admin/crm/CrmFilterBar";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";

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
  payload: Record<string, any>;
  createdAt: string;
}

export default function AdminExplorerLeadsPage() {
  const [leads, setLeads] = useState<ExplorerLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeItem, setActiveItem] = useState<ExplorerLead | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ items?: ExplorerLead[]; submissions?: ExplorerLead[] }>("/api/admin/submissions");
      setLeads(res.items || res.submissions || []);
    } catch {
      setLeads([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const filteredData = useMemo(() => {
    return leads.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          item.name?.toLowerCase().includes(q) ||
          item.phone?.toLowerCase().includes(q) ||
          item.email?.toLowerCase().includes(q) ||
          item.city?.toLowerCase().includes(q) ||
          item.wishlist?.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [leads, searchQuery]);

  const handleExportCsv = () => {
    window.location.href = "/api/admin/submissions/export";
  };

  const columns: Column<ExplorerLead>[] = [
    {
      key: "name",
      header: "Explorer Name",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] text-slate-500">
            {row.phone}
          </p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Origin City",
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-800 capitalize">
          {row.city || row.payload?.city || "—"}
        </span>
      ),
    },
    {
      key: "wishlist",
      header: "Dream Circuit & Style",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800 text-xs truncate max-w-[200px]">
            {row.wishlist || row.payload?.destinationWishlist || row.payload?.circuit || "General Interest"}
          </p>
          <p className="text-[0.6875rem] text-slate-500 truncate">
            {row.travelStyle || row.payload?.travelStyle || "Slow Travel"}
          </p>
        </div>
      ),
    },
    {
      key: "groupSize",
      header: "Party Size",
      render: (row) => (
        <span className="rounded bg-slate-100 px-2 py-0.5 font-[family-name:var(--font-mono)] text-[0.6875rem] font-medium text-slate-700">
          {row.groupSize || row.payload?.partySize || "Solo / Pair"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Submitted",
      sortable: true,
      render: (row) => (
        <span className="font-[family-name:var(--font-mono)] text-xs text-slate-500 whitespace-nowrap">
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
          onClick={fetchLeads}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
        >
          Refresh
        </button>
      </div>

      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Filter explorer profiles by name, phone, city, circuit…"
        onResetFilters={() => setSearchQuery("")}
        onExportCsv={handleExportCsv}
        isExporting={isExporting}
      />

      <CrmDataTable
        columns={columns}
        data={filteredData}
        keyField="id"
        isLoading={loading}
        emptyMessage="No explorer profiles found."
        onRowClick={(row) => setActiveItem(row)}
      />

      <CrmSlideOver
        isOpen={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.name || "Explorer Profile"}
        subtitle={activeItem?.id ? `Submission ID: ${activeItem.id}` : undefined}
      >
        {activeItem && (
          <div className="space-y-6 text-xs text-slate-700">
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
                    {activeItem.phone}
                  </p>
                  <a
                    href={`https://wa.me/${activeItem.phone.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-1 text-[0.6875rem] font-semibold text-emerald-600 hover:underline"
                  >
                    Open WhatsApp Chat ↗
                  </a>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">
                Detailed Travel Preferences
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
          </div>
        )}
      </CrmSlideOver>
    </div>
  );
}
