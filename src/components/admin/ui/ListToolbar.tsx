"use client";

import type { ReactNode } from "react";
import { SearchInput } from "./SearchInput";
import { Select } from "./Field";
import { Button } from "./Button";
import { cn } from "@/lib/admin/ui/cn";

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
  // One filter fits beside the search box, even on a phone. More go on their own sliding row there.
  const inline = filters.length <= 1;

  const filterControls = filters.map((filter) => (
    <Select
      key={filter.key}
      aria-label={filter.label}
      value={filter.value}
      onChange={(e) => filter.onChange(e.target.value)}
      className={cn(
        "shrink-0",
        inline ? "w-[8.5rem] sm:w-44" : "w-[9.5rem] sm:w-44",
        filter.value !== "all" && "[&_select]:border-stone-400 [&_select]:font-medium"
      )}
    >
      <option value="all">{filter.allLabel}</option>
      {filter.options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  ));

  const clear = onReset && hasActive && (
    <Button variant="ghost" onClick={onReset} className="shrink-0">
      Clear
    </Button>
  );

  return (
    <div className="flex flex-col gap-2 border-b border-stone-200 px-3 py-2.5 sm:px-4 sm:py-3">
      {scopes && <div className="no-scrollbar -mx-1 overflow-x-auto px-1">{scopes}</div>}
      <div className="flex items-center gap-2">
        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
          label={searchLabel}
          className="flex-1 sm:max-w-sm"
        />
        {inline && filterControls}
        {!inline && <div className="hidden items-center gap-2 sm:flex">{filterControls}</div>}
        <div className="hidden sm:block">{clear}</div>
        {actions && <div className="flex shrink-0 items-center gap-2 sm:ml-auto">{actions}</div>}
      </div>
      {(!inline || clear) && (
        <div className={cn("no-scrollbar -mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:hidden", inline && !clear && "hidden")}>
          {!inline && filterControls}
          {clear}
        </div>
      )}
    </div>
  );
}
