"use client";

import type { ReactNode } from "react";
import { SearchInput } from "./SearchInput";
import { Select } from "./Field";
import { Button } from "./Button";

export type ToolbarFilter = {
  key: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Label for the "all" option, e.g. "All statuses". */
  allLabel: string;
  options: Array<{ value: string; label: string }>;
};

/** Search, filters, quick scopes and actions above a list. Sits inside the DataTable card. */
export function ListToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  searchLabel,
  filters = [],
  scopes,
  onReset,
  actions,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  searchLabel: string;
  filters?: ToolbarFilter[];
  /** Usually a SegmentedControl of quick filters. */
  scopes?: ReactNode;
  onReset?: () => void;
  actions?: ReactNode;
}) {
  const hasActive = search.trim() !== "" || filters.some((f) => f.value !== "all");

  return (
    <div className="flex flex-col gap-2.5 border-b border-stone-200 px-3 py-3 sm:px-4">
      {scopes && <div className="no-scrollbar -mx-1 overflow-x-auto px-1">{scopes}</div>}
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
          label={searchLabel}
          className="w-full sm:w-auto sm:min-w-64 sm:flex-1 lg:max-w-sm"
        />
        {filters.map((filter) => (
          <Select
            key={filter.key}
            aria-label={filter.label}
            value={filter.value}
            onChange={(e) => filter.onChange(e.target.value)}
            className="w-[calc(50%-0.25rem)] sm:w-44"
          >
            <option value="all">{filter.allLabel}</option>
            {filter.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        ))}
        {onReset && hasActive && (
          <Button variant="ghost" onClick={onReset}>
            Clear filters
          </Button>
        )}
        {actions && <div className="flex items-center gap-2 sm:ml-auto">{actions}</div>}
      </div>
    </div>
  );
}
