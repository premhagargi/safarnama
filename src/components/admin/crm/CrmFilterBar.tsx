import React from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";

export interface FilterOption {
  key: string;
  label: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
}

interface CrmFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchPlaceholder?: string;
  filters?: FilterOption[];
  onResetFilters?: () => void;
  onExportCsv?: () => void;
  isExporting?: boolean;
  extraActions?: React.ReactNode;
}

function pluralizeFilterLabel(label: string): string {
  if (label.endsWith("s")) return `${label}es`;
  return `${label}s`;
}

export function CrmFilterBar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search records…",
  filters = [],
  onResetFilters,
  onExportCsv,
  isExporting = false,
  extraActions,
}: CrmFilterBarProps) {
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    filters.some((f) => f.value !== "" && f.value !== "all");

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-modal)] border border-slate-200 bg-white p-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative min-w-[240px] flex-1 sm:max-w-md">
          <Icon
            name="search"
            size={16}
            strokeWidth={2}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-[var(--radius-input)] border border-slate-200 bg-slate-50/70 pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition-colors focus:border-brand-crimson focus:bg-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <Icon name="close" size={14} strokeWidth={2} />
            </button>
          )}
        </div>

        {/* Dynamic Filters & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((filter) => (
            <div key={filter.key} className="flex items-center">
              <select
                value={filter.value}
                onChange={(e) => filter.onChange(e.target.value)}
                aria-label={filter.label}
                className="h-9 rounded-[var(--radius-input)] border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-brand-crimson focus:bg-white"
              >
                <option value="all">All {pluralizeFilterLabel(filter.label)}</option>
                {filter.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          {onResetFilters && hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="h-9 rounded-[var(--radius-control)] border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              Reset
            </button>
          )}

          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              disabled={isExporting}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 shadow-2xs cursor-pointer"
            >
              {isExporting ? (
                <Spinner size={14} className="text-slate-600" />
              ) : (
                <Icon name="download" size={14} strokeWidth={2} className="text-slate-500" />
              )}
              <span>Export CSV</span>
            </button>
          )}

          {extraActions}
        </div>
      </div>
    </div>
  );
}
