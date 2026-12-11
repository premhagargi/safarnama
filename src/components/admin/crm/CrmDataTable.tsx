"use client";

import React, { useState, useMemo } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  render?: (row: T) => React.ReactNode;
}

export interface ServerPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange?: (newPageSize: number) => void;
}

interface CrmDataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyField: keyof T | ((row: T) => string);
  isLoading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  actions?: React.ReactNode;
  initialPageSize?: number;
  serverPagination?: ServerPagination;
}

export function CrmDataTable<T extends object>({
  columns,
  data,
  keyField,
  isLoading = false,
  emptyMessage = "No records found matching criteria.",
  onRowClick,
  selectable = false,
  selectedIds,
  onSelectionChange,
  actions,
  initialPageSize = 25,
  serverPagination,
}: CrmDataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const isServer = Boolean(serverPagination);

  const getKey = (row: T): string => {
    if (typeof keyField === "function") return keyField(row);
    return String(row[keyField]);
  };

  const handleSort = (key: string) => {
    // Never sort client-side when server pagination is active (only 1 page of rows is loaded).
    if (isServer) return;
    if (sortKey === key) {
      if (sortOrder === "asc") setSortOrder("desc");
      else {
        setSortKey(null);
        setSortOrder("asc");
      }
    } else {
      setSortKey(key);
      setSortOrder("asc");
    }
  };

  const sortedData = useMemo(() => {
    if (isServer || !sortKey) return data;
    return [...data].sort((a, b) => {
      const valA = (a as Record<string, unknown>)[sortKey];
      const valB = (b as Record<string, unknown>)[sortKey];
      if (valA === valB) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;
      if (typeof valA === "number" && typeof valB === "number") {
        return sortOrder === "asc" ? valA - valB : valB - valA;
      }
      return sortOrder === "asc"
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [data, isServer, sortKey, sortOrder]);

  const activePage = isServer ? serverPagination!.page : currentPage;
  const activePageSize = isServer ? serverPagination!.pageSize : pageSize;
  const totalCount = isServer ? serverPagination!.total : sortedData.length;
  const totalPages = isServer
    ? Math.max(1, serverPagination!.totalPages)
    : Math.max(1, Math.ceil(totalCount / activePageSize));

  const pageStart = (activePage - 1) * activePageSize;
  const pageEnd = isServer
    ? Math.min(pageStart + data.length, totalCount)
    : Math.min(pageStart + activePageSize, totalCount);
  const displayStart = totalCount === 0 ? 0 : pageStart + 1;

  const paginatedData = isServer
    ? sortedData
    : sortedData.slice(pageStart, pageEnd);

  const isAllPageSelected =
    paginatedData.length > 0 &&
    Boolean(selectedIds) &&
    paginatedData.every((row) => selectedIds!.has(getKey(row)));

  const toggleSelectAll = () => {
    if (!onSelectionChange || !selectedIds) return;
    const next = new Set(selectedIds);
    if (isAllPageSelected) {
      paginatedData.forEach((row) => next.delete(getKey(row)));
    } else {
      paginatedData.forEach((row) => next.add(getKey(row)));
    }
    onSelectionChange(next);
  };

  const toggleSelectRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onSelectionChange || !selectedIds) return;
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  };

  const handlePageChange = (newPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, newPage));
    if (isServer) {
      serverPagination!.onPageChange(clamped);
    } else {
      setCurrentPage(clamped);
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    if (isServer) {
      serverPagination!.onPageSizeChange?.(newSize);
    } else {
      setPageSize(newSize);
      setCurrentPage(1);
    }
  };

  return (
    <div className="flex flex-col rounded-[var(--radius-modal)] border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Optional Top Bulk Actions Bar */}
      {selectable && selectedIds && selectedIds.size > 0 && (
        <div className="flex items-center justify-between border-b border-slate-200 bg-brand-crimson/5 px-4 py-2.5 text-xs text-slate-900">
          <span className="font-semibold">
            {selectedIds.size} record{selectedIds.size > 1 ? "s" : ""} selected
          </span>
          <div className="flex items-center gap-2">{actions}</div>
        </div>
      )}

      {/* Table Container with Responsive Horizontal Scroll */}
      <div className="no-scrollbar overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
              {selectable && (
                <th className="w-10 px-4 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={isAllPageSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all on this page"
                    className="h-4 w-4 rounded border-slate-300 accent-brand-crimson"
                  />
                </th>
              )}
              {columns.map((col) => {
                // Hide sort affordance entirely when serverPagination is passed
                const canSort = !isServer && Boolean(col.sortable);
                return (
                  <th
                    key={col.key}
                    onClick={() => canSort && handleSort(col.key)}
                    className={`px-4 py-3 font-semibold whitespace-nowrap ${
                      canSort ? "cursor-pointer select-none hover:text-slate-900" : ""
                    } ${col.className || ""}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{col.header}</span>
                      {canSort && (
                        <span className="text-slate-400">
                          {sortKey === col.key ? (
                            sortOrder === "asc" ? (
                              <Icon name="chevronUp" size={12} strokeWidth={2} />
                            ) : (
                              <Icon name="chevron" size={12} strokeWidth={2} />
                            )
                          ) : (
                            <Icon name="sort" size={12} strokeWidth={1.8} />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="py-16 text-center text-slate-500"
                >
                  <div className="flex flex-col items-center justify-center gap-2.5">
                    <Spinner size={22} className="text-brand-crimson" />
                    <p className="text-xs text-slate-500 font-medium">Loading data…</p>
                  </div>
                </td>
              </tr>
            ) : paginatedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="py-16 text-center text-slate-500"
                >
                  <p className="text-sm font-medium text-slate-600">{emptyMessage}</p>
                </td>
              </tr>
            ) : (
              paginatedData.map((row) => {
                const id = getKey(row);
                const isSelected = selectedIds?.has(id);
                return (
                  <tr
                    key={id}
                    onClick={() => onRowClick?.(row)}
                    className={`transition-colors ${
                      onRowClick ? "cursor-pointer" : ""
                    } ${
                      isSelected
                        ? "bg-brand-crimson/5 hover:bg-brand-crimson/10"
                        : "hover:bg-slate-50/80"
                    }`}
                  >
                    {selectable && (
                      <td className="w-10 px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected || false}
                          onClick={(e) => toggleSelectRow(id, e)}
                          onChange={() => {}}
                          aria-label={`Select row ${id}`}
                          className="h-4 w-4 rounded border-slate-300 accent-brand-crimson"
                        />
                      </td>
                    )}
                    {columns.map((col) => {
                      const raw = (row as Record<string, unknown>)[col.key];
                      return (
                        <td key={col.key} className={`px-4 py-3.5 text-slate-700 ${col.className || ""}`}>
                          {col.render ? col.render(row) : String(raw ?? "—")}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {!isLoading && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="text-slate-900">{displayStart}</strong> to{" "}
              <strong className="text-slate-900">{pageEnd}</strong> of{" "}
              <strong className="text-slate-900">{totalCount}</strong> records
            </span>
            <div className="h-4 w-px bg-slate-200" />
            <div className="flex items-center gap-1.5">
              <span>Per page:</span>
              <select
                value={activePageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                className="rounded-[var(--radius-input)] border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 outline-none focus:border-brand-crimson"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={activePage <= 1}
              onClick={() => handlePageChange(1)}
              className="grid h-7 w-7 place-items-center rounded-[var(--radius-control)] border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-default"
              aria-label="First page"
            >
              <Icon name="chevronsLeft" size={14} strokeWidth={2} />
            </button>
            <button
              type="button"
              disabled={activePage <= 1}
              onClick={() => handlePageChange(activePage - 1)}
              className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-control)] border border-slate-200 px-2.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <Icon name="chevronLeft" size={12} strokeWidth={2} />
              <span>Prev</span>
            </button>
            <span className="px-2 font-medium text-slate-800">
              {activePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={activePage >= totalPages}
              onClick={() => handlePageChange(activePage + 1)}
              className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-control)] border border-slate-200 px-2.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <span>Next</span>
              <Icon name="chevronRight" size={12} strokeWidth={2} />
            </button>
            <button
              type="button"
              disabled={activePage >= totalPages}
              onClick={() => handlePageChange(totalPages)}
              className="grid h-7 w-7 place-items-center rounded-[var(--radius-control)] border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-default"
              aria-label="Last page"
            >
              <Icon name="chevronsRight" size={14} strokeWidth={2} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
