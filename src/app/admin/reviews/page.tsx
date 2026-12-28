"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatCount, formatDate, pluralize } from "@/lib/admin/ui/format";
import { Stars } from "@/components/ui/Stars";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Button } from "@/components/admin/ui/Button";
import { reviewApi, type ReviewRow } from "@/components/admin/reviews/api";
import { ReviewBadge, ReviewDrawer } from "@/components/admin/reviews/ReviewDrawer";

const COLUMNS: Column<ReviewRow>[] = [
  {
    key: "review",
    header: "Review",
    render: (r) => (
      <div className="min-w-0 max-w-[52ch]">
        <Stars rating={r.rating} size={13} className="text-brand-crimson" />
        <p className="mt-1 line-clamp-2 text-stone-900">{r.body}</p>
      </div>
    ),
  },
  {
    key: "guest",
    header: "Guest",
    hideBelow: "sm",
    render: (r) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-stone-900">{r.guest}</p>
        <p className="truncate text-xs text-stone-500">{r.tripName}</p>
      </div>
    ),
  },
  { key: "status", header: "Status", render: (r) => <ReviewBadge review={r} /> },
  { key: "date", header: "Written", align: "right", hideBelow: "md", render: (r) => <span className="oxd-num text-stone-600">{formatDate(r.createdAt)}</span> },
];

export default function ReviewsPage() {
  const qc = useQueryClient();
  const list = useListFilters({ defaultFilters: { status: "PENDING", trip: "all" } });
  const { status, trip } = list.filters;
  const [openId, setOpenId] = useState<string | null>(null);

  const params = {
    page: list.page,
    limit: list.pageSize,
    status: status === "all" ? undefined : status,
    trip: trip === "all" ? undefined : trip,
    q: list.debouncedSearch || undefined,
  };
  const query = useQuery({ queryKey: crmKeys.reviews(params), queryFn: () => reviewApi.list(params), placeholderData: keepPreviousData });
  const d = query.data;
  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: ["admin", "reviews"] }), qc.invalidateQueries({ queryKey: ["admin", "booking-review"] })]);
  const open = d?.reviews.find((r) => r.id === openId) ?? null;
  const filtered = list.debouncedSearch !== "" || trip !== "all" || status !== "PENDING";
  const rejected = d?.rejectedByStar.map((n, i) => (n ? `${formatCount(n)} with ${pluralize(i + 1, "star")}` : null)).filter(Boolean);

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Reviews"
      />
      <DataTable
        label="Reviews"
        phoneRow={(r) => ({
          title: (
            <span className="flex items-center gap-2">
              <span className="truncate">{r.guest}</span>
              <Stars rating={r.rating} size={11} className="shrink-0 text-brand-crimson" />
            </span>
          ),
          sub: r.body,
          badge: <ReviewBadge review={r} />,
        })}
        columns={COLUMNS}
        rows={d?.reviews}
        getRowKey={(r) => r.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(r) => setOpenId(r.id)}
        rowLabel={(r) => `Open ${r.guest}'s review`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search reviews"
            searchLabel="Search reviews"
            onReset={list.resetFilters}
            filters={[
              {
                key: "trip",
                label: "Trip",
                value: trip,
                onChange: (v) => list.setFilter("trip", v),
                allLabel: "All trips",
                options: (d?.trips ?? []).map((t) => ({ value: t.slug, label: t.name })),
              },
            ]}
            scopes={
              <SegmentedControl
                label="Show"
                value={status}
                onChange={(v) => list.setFilter("status", v)}
                options={[
                  { value: "PENDING", label: "To read", count: d?.counts.PENDING },
                  { value: "APPROVED", label: "On the site", count: d?.counts.APPROVED },
                  { value: "REJECTED", label: "Not published", count: d?.counts.REJECTED },
                  { value: "all", label: "All" },
                ]}
              />
            }
          />
        }
        empty={
          filtered ? (
            <EmptyState icon="search" title="No reviews here" action={<Button onClick={list.resetFilters}>Show reviews to read</Button>} />
          ) : (
            <EmptyState
              icon="star"
              title="Nothing to read"
              description="Guests get an email two days after their trip. To ask sooner, open a finished booking and send the link."
            />
          )
        }
        pagination={
          d && { page: d.page, pageSize: d.limit, total: d.total, totalPages: d.totalPages, onPageChange: list.setPage, onPageSizeChange: list.setPageSize }
        }
      />
      {rejected && rejected.length > 0 && (
        <p className="text-xs text-stone-600">Not published so far: {rejected.join(", ")}. If these are mostly low ratings, look at why.</p>
      )}
      <ReviewDrawer key={openId ?? "none"} review={open} onClose={() => setOpenId(null)} onChanged={refresh} />
    </div>
  );
}
