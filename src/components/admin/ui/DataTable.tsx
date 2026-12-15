"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { formatCount } from "@/lib/admin/ui/format";
import { Skeleton, LoadingStatus } from "./Skeleton";
import { ErrorState } from "./EmptyState";
import { Button } from "./Button";
import { Select } from "./Field";

export type Column<T> = {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: "left" | "right";
  /** Hide on narrow screens; the column's content should also live in another column there. */
  hideBelow?: "sm" | "md" | "lg";
  className?: string;
};

export type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
};

const HIDE: Record<NonNullable<Column<unknown>["hideBelow"]>, string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

const PAGE_SIZES = [10, 25, 50, 100];

type DataTableProps<T> = {
  /** Accessible name for the table. */
  label: string;
  columns: Column<T>[];
  rows: T[] | undefined;
  getRowKey: (row: T) => string;
  isLoading: boolean;
  /** Background refetch: shows a thin progress bar without hiding rows. */
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty: ReactNode;
  onRowClick?: (row: T) => void;
  /** Screen-reader text for a clickable row, e.g. "Open booking OXD-123". */
  rowLabel?: (row: T) => string;
  rowClassName?: (row: T) => string | undefined;
  toolbar?: ReactNode;
  pagination?: Pagination;
};

/** The one list table of the CRM: sticky header, skeleton rows, empty/error states, keyboard rows. */
export function DataTable<T>({
  label,
  columns,
  rows,
  getRowKey,
  isLoading,
  isFetching = false,
  error,
  onRetry,
  empty,
  onRowClick,
  rowLabel,
  rowClassName,
  toolbar,
  pagination,
}: DataTableProps<T>) {
  const hasRows = Boolean(rows && rows.length > 0);
  const showError = Boolean(error) && !hasRows;

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick?.(row);
    }
  };

  return (
    <section
      aria-label={label}
      className="relative min-w-0 overflow-clip rounded-xl border border-stone-200 bg-white shadow-[0_1px_2px_rgb(28_25_23/0.04)]"
    >
      {toolbar}
      {isFetching && !isLoading && (
        <div className="absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden" aria-hidden="true">
          <div className="oxd-skeleton h-full w-full !bg-[linear-gradient(90deg,transparent,#c42746,transparent)]" />
        </div>
      )}
      {/* The page scrolls, not a box inside it: a fixed-height box cut the list and its page controls off on shorter screens.
          Sideways scrolling stays for narrow screens; the page controls stick to the bottom of the window (below). */}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-left text-[13px]">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-medium text-stone-500 first:pl-4 sm:first:pl-5",
                    col.align === "right" && "text-right",
                    col.hideBelow && HIDE[col.hideBelow]
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }, (_, r) => (
                <tr key={r}>
                  {columns.map((col, c) => (
                    <td
                      key={col.key}
                      className={cn("border-b border-stone-100 px-4 py-4 sm:first:pl-5", col.hideBelow && HIDE[col.hideBelow])}
                    >
                      <Skeleton className={cn("h-3.5", c === 0 ? "w-28" : "w-20", col.align === "right" && "ml-auto")} />
                    </td>
                  ))}
                </tr>
              ))
            ) : showError ? (
              <tr>
                <td colSpan={columns.length}>
                  <ErrorState error={error} onRetry={onRetry} />
                </td>
              </tr>
            ) : !hasRows ? (
              <tr>
                <td colSpan={columns.length}>{empty}</td>
              </tr>
            ) : (
              rows!.map((row) => {
                const clickable = Boolean(onRowClick);
                return (
                  <tr
                    key={getRowKey(row)}
                    onClick={clickable ? () => onRowClick?.(row) : undefined}
                    onKeyDown={clickable ? (e) => onRowKeyDown(e, row) : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    aria-label={clickable && rowLabel ? rowLabel(row) : undefined}
                    className={cn(
                      "group transition-colors",
                      clickable && "cursor-pointer hover:bg-stone-50 focus-visible:bg-stone-50 focus-visible:-outline-offset-2",
                      rowClassName?.(row)
                    )}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          "border-b border-stone-100 px-4 py-3 align-middle text-stone-700 group-last:border-b-0 sm:first:pl-5",
                          col.align === "right" && "text-right",
                          col.hideBelow && HIDE[col.hideBelow],
                          col.className
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {isLoading && <LoadingStatus label={`Loading ${label.toLowerCase()}`} />}
      {pagination && hasRows && <PaginationBar {...pagination} shown={rows!.length} />}
    </section>
  );
}

function PaginationBar({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  shown,
}: Pagination & { shown: number }) {
  const pages = Math.max(1, totalPages);
  const start = (page - 1) * pageSize + 1;
  const end = start + shown - 1;

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-white px-4 py-2.5 text-[13px] text-stone-500 sm:sticky sm:bottom-0 sm:z-10 sm:px-5"
    >
      <p className="oxd-num" aria-live="polite">
        <span className="font-medium text-stone-800">
          {formatCount(start)}–{formatCount(end)}
        </span>{" "}
        of {formatCount(total)}
      </p>
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <Select
            aria-label="Rows per page"
            value={String(pageSize)}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="w-[7.5rem]"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </Select>
        )}
        <Button
          size="sm"
          icon="chevronLeft"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        />
        <span className="oxd-num min-w-14 text-center">
          {page} / {pages}
        </span>
        <Button
          size="sm"
          icon="chevronRight"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        />
      </div>
    </nav>
  );
}
