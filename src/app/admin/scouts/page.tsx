"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { formatCount, formatInr, pluralize } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Button } from "@/components/admin/ui/Button";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { AwardPointsModal, CreateScoutModal, EditScoutModal } from "@/components/admin/scouts/ScoutModals";
import { referralLink, type ScoutItem, type ScoutListResponse } from "@/components/admin/scouts/types";

export default function AdminScoutsPage() {
  const list = useListFilters({ defaultFilters: {} });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ScoutItem | null>(null);
  const [awarding, setAwarding] = useState<ScoutItem | null>(null);

  const query = useQuery({
    queryKey: adminQueryKeys.scouts({ page: list.page, limit: list.pageSize, q: list.debouncedSearch || undefined }),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(list.page), limit: String(list.pageSize) });
      if (list.debouncedSearch) sp.set("q", list.debouncedSearch);
      return api<ScoutListResponse>(`/api/admin/scouts?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const columns: Column<ScoutItem>[] = [
    {
      key: "name",
      header: "Scout",
      render: (s) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-900">{s.name}</p>
          <p className="truncate text-xs text-stone-500">
            {s.email}
            {s.cohort !== "—" && ` · ${s.cohort}`}
          </p>
        </div>
      ),
    },
    {
      key: "code",
      header: "Referral code",
      hideBelow: "sm",
      render: (s) =>
        s.referralCode === "—" ? (
          <span className="text-stone-500">None</span>
        ) : (
          <span className="flex items-center gap-1">
            <span className="oxd-num font-medium text-stone-800">{s.referralCode}</span>
            <CopyButton value={referralLink(s.referralCode)} what="Referral link" />
          </span>
        ),
    },
    { key: "bookings", header: "Bookings", align: "right", render: (s) => <span className="oxd-num">{formatCount(s.bookingsCount)}</span> },
    {
      key: "points",
      header: "Points",
      align: "right",
      hideBelow: "md",
      render: (s) => <span className="oxd-num">{formatCount(s.pointsBalance)}</span>,
    },
    {
      key: "earnings",
      header: "Earned",
      align: "right",
      hideBelow: "md",
      render: (s) => <span className="oxd-num font-medium text-stone-900">{formatInr(s.totalEarningsInr)}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      render: (s) => (
        <span className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setAwarding(s)}>
            Award points
          </Button>
          <Button size="sm" variant="ghost" icon="edit" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)} />
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Scouts & partners"
        actions={
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
            Add scout
          </Button>
        }
      />
      <DataTable
        label="Scouts"
        phoneRow={(s) => ({
          title: s.name,
          sub: [pluralize(s.bookingsCount, "booking"), `${formatCount(s.pointsBalance)} points`, s.referralCode === "—" ? null : s.referralCode]
            .filter(Boolean)
            .join(" · "),
          action: (
            <span className="flex gap-1">
              <Button size="sm" variant="secondary" onClick={() => setAwarding(s)}>
                Award
              </Button>
              <Button size="sm" variant="ghost" icon="edit" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)} />
            </span>
          ),
        })}
        columns={columns}
        rows={query.data?.scouts}
        getRowKey={(s) => s.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search scouts"
            searchLabel="Search scouts"
            onReset={list.resetFilters}
          />
        }
        empty={
          list.debouncedSearch ? (
            <EmptyState icon="search" title={`No scouts match “${list.debouncedSearch}”`} action={<Button onClick={list.resetFilters}>Clear search</Button>} />
          ) : (
            <EmptyState
              icon="scouts"
              title="No scouts yet"
              description="Add your first ambassador to start tracking referrals."
              action={
                <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                  Add scout
                </Button>
              }
            />
          )
        }
        pagination={
          query.data && {
            page: query.data.page,
            pageSize: query.data.limit,
            total: query.data.total,
            totalPages: query.data.pages,
            onPageChange: list.setPage,
            onPageSizeChange: list.setPageSize,
          }
        }
      />
      <CreateScoutModal open={creating} onClose={() => setCreating(false)} />
      <EditScoutModal scout={editing} onClose={() => setEditing(null)} />
      <AwardPointsModal scout={awarding} onClose={() => setAwarding(null)} />
    </>
  );
}
