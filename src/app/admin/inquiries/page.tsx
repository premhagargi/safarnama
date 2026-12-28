"use client";

import { toast } from "sonner";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { displayKindLabel, getStatusMeta } from "@/lib/admin/status";
import { downloadCsv } from "@/lib/admin/ui/csv";
import { formatRelative, pluralize } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { useOpenParam } from "@/lib/admin/ui/use-open-param";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge, StatusBadge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { InquiryDrawer } from "@/components/admin/inquiries/InquiryDrawer";
import {
  INQUIRY_KINDS,
  INQUIRY_STATUSES,
  inquiryInterest,
  type InquiryItem,
  type InquiryListResponse,
} from "@/components/admin/inquiries/types";

export default function AdminInquiriesPage() {
  const now = useNow();
  const list = useListFilters({ defaultFilters: { kind: "all", status: "all" } });
  const [open, setOpen] = useOpenParam();
  const { kind, status } = list.filters;

  const query = useQuery({
    queryKey: adminQueryKeys.inquiries({
      page: list.page,
      limit: list.pageSize,
      kind: kind !== "all" ? kind : undefined,
      status: status !== "all" ? status : undefined,
      q: list.debouncedSearch || undefined,
    }),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(list.page), limit: String(list.pageSize) });
      if (kind !== "all") sp.set("kind", kind);
      if (status !== "all") sp.set("status", status);
      if (list.debouncedSearch) sp.set("q", list.debouncedSearch);
      return api<InquiryListResponse>(`/api/admin/inquiries?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const items = query.data?.items;
  const newByKind = query.data?.newByKind ?? {};
  const kindOptions = [
    { value: "all", label: "All types" },
    ...INQUIRY_KINDS.map((k) => ({ value: k, label: displayKindLabel(k), count: newByKind[k] || undefined, countNote: "new" })),
  ];

  const exportPage = () => {
    if (!items?.length) return;
    downloadCsv(
      `onex-inquiries-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Received", "Type", "Status", "Name", "Phone", "Email", "Interested in", "City", "Scout"],
      items.map((i) => [
        i.createdAt,
        displayKindLabel(i.kind),
        getStatusMeta(i.status).label,
        i.name,
        i.phone,
        i.email,
        inquiryInterest(i),
        i.payload?.city ? String(i.payload.city) : "",
        i.referralCode,
      ])
    );
    toast.success(`Exported ${pluralize(items.length, "inquiry", "inquiries")} from this page`);
  };

  const columns: Column<InquiryItem>[] = [
    {
      key: "name",
      header: "Contact",
      render: (i) => (
        <div className="min-w-0">
          <p className="flex items-center gap-2 truncate font-medium text-stone-900">
            {i.name}
            {i.referralCode && <Badge tone="accent">Scout {i.referralCode}</Badge>}
          </p>
          <p className="truncate text-xs text-stone-500">{i.email ?? i.phone ?? "No contact details"}</p>
        </div>
      ),
    },
    {
      key: "interest",
      header: "Interested in",
      hideBelow: "md",
      render: (i) => <p className="max-w-64 truncate text-stone-700">{inquiryInterest(i)}</p>,
    },
    { key: "kind", header: "Type", hideBelow: "lg", render: (i) => <span className="text-stone-600">{displayKindLabel(i.kind)}</span> },
    { key: "status", header: "Stage", render: (i) => <StatusBadge status={i.status} /> },
    {
      key: "created",
      header: "Received",
      align: "right",
      hideBelow: "sm",
      render: (i) => (
        <time dateTime={i.createdAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(i.createdAt, now)}
        </time>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Inquiries"
        actions={
          <Button icon="download" onClick={exportPage} disabled={!items?.length}>
            Export page (CSV)
          </Button>
        }
      />
      <DataTable
        label="Inquiries"
        phoneRow={(i) => ({
          title: i.name,
          aside: (
            <time dateTime={i.createdAt} className="text-[12.5px] font-normal text-stone-500">
              {formatRelative(i.createdAt, now)}
            </time>
          ),
          sub: [displayKindLabel(i.kind), inquiryInterest(i)].filter(Boolean).join(" · "),
          badge: <StatusBadge status={i.status} />,
        })}
        columns={columns}
        rows={items}
        getRowKey={(i) => i.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(i) => setOpen(i.id)}
        rowLabel={(i) => `Open inquiry from ${i.name}`}
        rowClassName={(i) => (i.status === "NEW" ? "bg-amber-50/40" : undefined)}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search inquiries"
            searchLabel="Search inquiries"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl label="Inquiry type" options={kindOptions} value={kind} onChange={(v) => list.setFilter("kind", v)} />
            }
            filters={[
              {
                key: "status",
                label: "Stage",
                value: status,
                onChange: (v) => list.setFilter("status", v),
                allLabel: "All stages",
                options: INQUIRY_STATUSES.map((s) => ({ value: s, label: getStatusMeta(s).label })),
              },
            ]}
          />
        }
        empty={
          list.debouncedSearch || status !== "all" || kind !== "all" ? (
            <EmptyState icon="search" title="No inquiries match these filters" action={<Button onClick={list.resetFilters}>Clear filters</Button>} />
          ) : (
            <EmptyState icon="inbox" title="No inquiries yet" description="Forms submitted on the site land here." />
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
      <InquiryDrawer
        id={open}
        inquiry={open ? items?.find((i) => i.id === open) : undefined}
        loading={query.isLoading}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
