"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { formatDateTime, formatRelative, humanize, whatsappHref } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { useOpenParam } from "@/lib/admin/ui/use-open-param";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DownloadButton } from "@/components/admin/ui/DownloadButton";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { Drawer } from "@/components/admin/ui/Drawer";
import { DetailList } from "@/components/admin/ui/DetailList";
import { CustomerLink } from "@/components/admin/customers/CustomerLink";

/** Row from GET /api/admin/submissions — an Explorer profile from the campaign quiz. */
type ExplorerProfile = {
  id: string;
  campaignId: string | null;
  fullName: string;
  email: string | null;
  normalizedPhone: string;
  gender: string | null;
  dreamDestination: string | null;
  revealedDestination: string | null;
  passSerial: string | null;
  referralCode: string | null;
  createdAt: string;
};

type ExplorerListResponse = { total: number; page: number; limit: number; pages: number; items: ExplorerProfile[] };

export default function AdminExplorerProfilesPage() {
  const now = useNow();
  const list = useListFilters({ defaultFilters: {} });
  const [open, setOpen] = useOpenParam();

  const query = useQuery({
    queryKey: adminQueryKeys.submissions({ page: list.page, limit: list.pageSize, q: list.debouncedSearch || undefined }),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(list.page), limit: String(list.pageSize) });
      if (list.debouncedSearch) sp.set("q", list.debouncedSearch);
      return api<ExplorerListResponse>(`/api/admin/submissions?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const selected = open ? query.data?.items.find((p) => p.id === open) : undefined;

  const columns: Column<ExplorerProfile>[] = [
    {
      key: "name",
      header: "Explorer",
      render: (p) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-900">{p.fullName}</p>
          <p className="oxd-num truncate text-xs text-stone-500">{p.email ?? p.normalizedPhone}</p>
        </div>
      ),
    },
    {
      key: "dream",
      header: "Dream destination",
      hideBelow: "sm",
      render: (p) => <span className="text-stone-700">{p.dreamDestination ?? "—"}</span>,
    },
    {
      key: "revealed",
      header: "Matched trip",
      hideBelow: "md",
      render: (p) => <span className="text-stone-700">{p.revealedDestination ?? "—"}</span>,
    },
    {
      key: "pass",
      header: "Pass",
      hideBelow: "lg",
      render: (p) => (p.passSerial ? <Badge tone="green">Issued</Badge> : <span className="text-stone-500">—</span>),
    },
    {
      key: "created",
      header: "Joined",
      align: "right",
      render: (p) => (
        <time dateTime={p.createdAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(p.createdAt, now)}
        </time>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Explorer profiles"
        actions={
          <DownloadButton href="/api/admin/submissions/export/" fallbackName="onex-explorer-leads.csv" what="the explorer export">
            Export all (CSV)
          </DownloadButton>
        }
      />
      <DataTable
        label="Explorer profiles"
        phoneRow={(p) => ({
          title: p.fullName,
          aside: (
            <time dateTime={p.createdAt} className="text-[12.5px] font-normal text-stone-500">
              {formatRelative(p.createdAt, now)}
            </time>
          ),
          sub: p.dreamDestination ? `Dreams of ${p.dreamDestination}` : (p.email ?? p.normalizedPhone),
          badge: p.passSerial ? <Badge tone="green">Pass issued</Badge> : undefined,
        })}
        columns={columns}
        rows={query.data?.items}
        getRowKey={(p) => p.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(p) => setOpen(p.id)}
        rowLabel={(p) => `Open profile of ${p.fullName}`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search profiles"
            searchLabel="Search explorer profiles"
            onReset={list.resetFilters}
          />
        }
        empty={
          list.debouncedSearch ? (
            <EmptyState icon="search" title={`No profiles match “${list.debouncedSearch}”`} action={<Button onClick={list.resetFilters}>Clear search</Button>} />
          ) : (
            <EmptyState icon="user" title="No explorer profiles yet" description="Quiz completions from the campaign pages appear here." />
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

      <Drawer open={Boolean(open)} onClose={() => setOpen(null)} title={selected?.fullName ?? "Explorer profile"} subtitle={selected && `Joined ${formatDateTime(selected.createdAt)}`}>
        {!selected ? (
          <EmptyState icon="user" title="Profile not in this view" description="Clear the search to find it again." />
        ) : (
          <div className="space-y-5">
            <DetailList
              items={[
                {
                  label: "Phone",
                  value: (
                    <span className="flex flex-wrap items-center gap-x-3">
                      <a href={`tel:${selected.normalizedPhone}`} className="oxd-num hover:underline">
                        {selected.normalizedPhone}
                      </a>
                      <a href={whatsappHref(selected.normalizedPhone)} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-emerald-700 hover:underline">
                        WhatsApp
                      </a>
                    </span>
                  ),
                },
                {
                  label: "Email",
                  value: selected.email ? (
                    <a href={`mailto:${selected.email}`} className="hover:underline">
                      {selected.email}
                    </a>
                  ) : (
                    "Not given"
                  ),
                },
                { label: "Dream destination", value: selected.dreamDestination ?? "—" },
                { label: "Matched trip", value: selected.revealedDestination ?? "—" },
                { label: "Explorer pass", value: selected.passSerial ?? "Not issued" },
                { label: "Campaign", value: selected.campaignId ? humanize(selected.campaignId) : "—" },
                ...(selected.referralCode ? [{ label: "Referral code", value: selected.referralCode }] : []),
              ]}
            />
            {selected.email && <CustomerLink email={selected.email} />}
          </div>
        )}
      </Drawer>
    </>
  );
}
