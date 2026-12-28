"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { formatCount } from "@/lib/admin/ui/format";
import { LoadingArea, Spinner } from "./Spinner";
import { EmptyState, ErrorState } from "./EmptyState";
import { Icon } from "./Icon";
import { errorMessage } from "@/lib/admin/ui/errors";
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
  /**
   * Where this column sits in the phone layout, where each row is a stacked block:
   * "title" leads the row, "aside" sits at its right edge, "meta" is a labelled line
   * below, "hide" leaves it out. By default the first column is the title, the first
   * right-aligned column the aside, and the rest are meta lines.
   */
  phone?: "title" | "aside" | "meta" | "hide";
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

/**
 * One list row on a phone, in two lines: what it is and its key figure on top,
 * one line of context and its state below. No labels: the parts speak for themselves.
 */
export type PhoneRow = {
  title: ReactNode;
  /** The key figure, at the right of the first line (an amount, a count, a time). */
  aside?: ReactNode;
  /** One line of context under the title. Truncates. */
  sub?: ReactNode;
  /** The row's state, at the right of the second line (usually a status badge). */
  badge?: ReactNode;
  /** An inline action (Accept, Approve) that sits at the right instead of the badge line. */
  action?: ReactNode;
};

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
  /** How each row reads on a phone. Without it, the columns' phone roles decide. */
  phoneRow?: (row: T) => PhoneRow;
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
  phoneRow,
}: DataTableProps<T>) {
  const hasRows = Boolean(rows && rows.length > 0);
  const showError = Boolean(error) && !hasRows;
  // A refetch (next page, new filter, refresh) failed while older rows are still on screen.
  const staleError = Boolean(error) && hasRows && !isFetching;
  // A page number past the end (an old link, or rows removed since): say so instead of "nothing yet".
  const pastTheEnd = !hasRows && !error && pagination && pagination.total > 0 && pagination.page > 1;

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
      {staleError && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-red-200 bg-red-50 px-4 py-2 text-[13px] text-red-900 sm:px-5">
          <Icon name="alert" size={14} className="shrink-0 text-red-600" />
          <p className="min-w-0 flex-1">
            <span className="font-medium">Couldn&rsquo;t load the latest.</span> {errorMessage(error)} The rows below are from before.
          </p>
          {onRetry && (
            <Button size="sm" variant="secondary" icon="refresh" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      )}
      {/* The page scrolls, not a box inside it: a fixed-height box cut the list and its page controls off on shorter screens.
          Sideways scrolling stays for narrow screens; the page controls stick to the bottom of the window (below). */}
      <div className="relative">
      <PhoneRows
        label={label}
        columns={columns}
        rows={rows}
        getRowKey={getRowKey}
        state={
          isLoading ? (
            <LoadingArea label={`Loading ${label.toLowerCase()}`} className="min-h-72" />
          ) : showError ? (
            <ErrorState error={error} onRetry={onRetry} />
          ) : pastTheEnd ? (
            <EmptyState
              icon="search"
              title={`There's no page ${pagination!.page}`}
              description={`This list has ${pluralizePages(pagination!.totalPages)} now.`}
              action={
                <Button onClick={() => pagination!.onPageChange(Math.max(1, pagination!.totalPages))}>
                  Go to page {Math.max(1, pagination!.totalPages)}
                </Button>
              }
            />
          ) : !hasRows ? (
            empty
          ) : null
        }
        onRowClick={onRowClick}
        rowLabel={rowLabel}
        rowClassName={rowClassName}
        phoneRow={phoneRow}
      />
      <div className="hidden overflow-x-auto sm:block">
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
              <tr>
                <td colSpan={columns.length}>
                  <LoadingArea label={`Loading ${label.toLowerCase()}`} className="min-h-72" />
                </td>
              </tr>
            ) : showError ? (
              <tr>
                <td colSpan={columns.length}>
                  <ErrorState error={error} onRetry={onRetry} />
                </td>
              </tr>
            ) : pastTheEnd ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState
                    icon="search"
                    title={`There's no page ${pagination!.page}`}
                    description={`This list has ${pluralizePages(pagination!.totalPages)} now.`}
                    action={
                      <Button onClick={() => pagination!.onPageChange(Math.max(1, pagination!.totalPages))}>
                        Go to page {Math.max(1, pagination!.totalPages)}
                      </Button>
                    }
                  />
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
      {isFetching && !isLoading && hasRows && (
        // A refresh or a new page/filter: the rows already shown stay put under a light veil with the spinner,
        // which fades in only if the fetch takes longer than a moment, so quick refreshes don't flicker.
        <div role="status" className="oxd-appear-late absolute inset-0 z-20 flex items-start justify-center bg-white/60 pt-20">
          <Spinner size={26} className="text-brand-crimson" />
          <span className="sr-only">Updating {label.toLowerCase()}</span>
        </div>
      )}
      </div>
      {pagination && hasRows && <PaginationBar {...pagination} shown={rows!.length} />}
    </section>
  );
}

type PhoneProps<T> = Pick<
  DataTableProps<T>,
  "label" | "columns" | "rows" | "getRowKey" | "onRowClick" | "rowLabel" | "rowClassName" | "phoneRow"
> & {
  state: ReactNode;
};

/** Builds a phone row from the columns when a page gives no phoneRow of its own. */
function rowFromColumns<T>(columns: Column<T>[]): (row: T) => PhoneRow {
  const titleCol = columns.find((c) => c.phone === "title") ?? columns.find((c) => !c.phone) ?? columns[0];
  const asideCol =
    columns.find((c) => c.phone === "aside") ??
    columns.find((c) => !c.phone && c !== titleCol && c.align === "right" && !c.hideBelow);
  const meta = columns.filter((c) => c !== titleCol && c !== asideCol && (c.phone === "meta" || (c.phone !== "hide" && !c.hideBelow)));
  return (row) => ({
    title: titleCol.render(row),
    aside: asideCol?.render(row),
    sub:
      meta.length > 0 ? (
        <span className="flex min-w-0 items-center gap-2 overflow-hidden">
          {meta.map((col) => (
            <span key={col.key} className="min-w-0 shrink truncate">
              {col.render(row)}
            </span>
          ))}
        </span>
      ) : undefined,
  });
}

/** Phones: each row is two quiet lines, like a mail or payments app, and the whole row opens it. */
function PhoneRows<T>({ label, columns, rows, getRowKey, state, onRowClick, rowLabel, rowClassName, phoneRow }: PhoneProps<T>) {
  if (state) return <div className="sm:hidden">{state}</div>;
  const toRow = phoneRow ?? rowFromColumns(columns);
  const clickable = Boolean(onRowClick);
  return (
    <ul aria-label={label} className="divide-y divide-stone-100 sm:hidden">
      {rows!.map((row) => {
        const r = toRow(row);
        const body = (
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-baseline justify-between gap-3">
                <div className="min-w-0 truncate text-[14.5px] font-medium leading-5 text-stone-900">{r.title}</div>
                {r.aside !== undefined && r.aside !== null && (
                  <div className="oxd-num shrink-0 text-[14px] font-medium leading-5 text-stone-900">{r.aside}</div>
                )}
              </div>
              {(r.sub || r.badge) && (
                <div className="mt-1 flex min-w-0 items-center justify-between gap-3">
                  <div className="min-w-0 truncate text-[13px] leading-5 text-stone-500">{r.sub}</div>
                  {r.badge && <div className="shrink-0">{r.badge}</div>}
                </div>
              )}
            </div>
            {r.action && <div className="shrink-0">{r.action}</div>}
          </div>
        );
        return (
          <li key={getRowKey(row)} className={cn("relative", rowClassName?.(row))}>
            {clickable ? (
              <div
                role="button"
                tabIndex={0}
                aria-label={rowLabel?.(row)}
                onClick={(e) => {
                  // A button or link inside the row (call, copy, approve) does its own thing.
                  if (!(e.target as Element).closest("a,button,input,select,label,textarea")) onRowClick?.(row);
                }}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onRowClick?.(row);
                  }
                }}
                className="cursor-pointer px-4 py-3 transition-colors active:bg-stone-100 focus-visible:bg-stone-50 focus-visible:-outline-offset-2"
              >
                {body}
              </div>
            ) : (
              <div className="px-4 py-3">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const pluralizePages = (n: number) => (n === 1 ? "1 page" : `${formatCount(n)} pages`);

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
            className="hidden w-[7.5rem] sm:block"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </Select>
        )}
        {pages > 1 && (
          <>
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
          </>
        )}
      </div>
    </nav>
  );
}
