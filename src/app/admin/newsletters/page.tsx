"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatCount, formatDateTime, formatRelative } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { AUDIENCES } from "@/lib/newsletter/audience";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge, StatusBadge } from "@/components/admin/ui/Badge";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { TemplatePicker } from "@/components/admin/newsletters/TemplatePicker";
import { newsletterApi } from "@/components/admin/newsletters/api";
import { MODE_COPY, pct, type NewsletterListItem, type NewsletterStatus } from "@/components/admin/newsletters/types";

type Scope = "active" | NewsletterStatus;
const SCOPES: Array<{ value: Scope; label: string }> = [
  { value: "active", label: "All" },
  { value: "DRAFT", label: "Drafts" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "SENT", label: "Sent" },
  { value: "ARCHIVED", label: "Archived" },
];
const audienceLabel = (key: string) => AUDIENCES.find((a) => a.key === key)?.label ?? key;
const hasReport = (n: NewsletterListItem) => n.status === "SENT" || n.status === "SENDING" || n.archivedFrom === "SENT";

export default function NewslettersPage() {
  const router = useRouter();
  const now = useNow();
  const [picking, setPicking] = useState(false);
  const list = useListFilters({ defaultFilters: { status: "active" } });
  const status = list.filters.status as Scope;

  // Scheduled sends also go out from here when someone has the CRM open, so a
  // missed cron run never holds a newsletter back for long. Quiet on purpose.
  useEffect(() => {
    newsletterApi.dispatchDue().catch(() => {});
  }, []);

  const params = { page: list.page, limit: list.pageSize, status, q: list.debouncedSearch || undefined };
  const query = useQuery({
    queryKey: crmKeys.newsletters(params),
    queryFn: () => newsletterApi.list(params),
    placeholderData: keepPreviousData,
  });
  const audience = useQuery({ queryKey: crmKeys.newsletterAudience(), queryFn: newsletterApi.audience, staleTime: 60_000 });

  const counts = query.data?.counts;
  const activeCount = counts ? counts.DRAFT + counts.SCHEDULED + counts.SENDING + counts.SENT : undefined;
  const mode = audience.data?.mode;

  const columns: Column<NewsletterListItem>[] = [
    {
      key: "name",
      header: "Newsletter",
      render: (n) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-900">{n.name}</p>
          <p className="truncate text-xs text-stone-500">{n.subject || "No subject yet"}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (n) => (
        <div>
          <StatusBadge status={n.status === "ARCHIVED" ? "ARCHIVED" : n.status} />
          <p className="oxd-num mt-1 whitespace-nowrap text-xs text-stone-500">
            {n.status === "SCHEDULED" && n.scheduledAt
              ? formatDateTime(n.scheduledAt)
              : n.sentAt
                ? `Sent ${formatRelative(n.sentAt, now)}`
                : n.status === "SENDING"
                  ? "Going out now"
                  : " "}
          </p>
        </div>
      ),
    },
    { key: "audience", header: "To", hideBelow: "lg", render: (n) => <span className="text-stone-600">{audienceLabel(n.audience)}</span> },
    {
      key: "recipients",
      header: "Sent to",
      align: "right",
      hideBelow: "md",
      render: (n) => <span className="oxd-num text-stone-700">{hasReport(n) ? formatCount(n.stats.recipients) : "–"}</span>,
    },
    {
      key: "opened",
      header: "Opened",
      align: "right",
      hideBelow: "sm",
      render: (n) => <span className="oxd-num text-stone-700">{hasReport(n) ? pct(n.stats.opened, n.stats.delivered || n.stats.recipients) : "–"}</span>,
    },
    {
      key: "clicked",
      header: "Clicked",
      align: "right",
      hideBelow: "md",
      render: (n) => <span className="oxd-num text-stone-700">{hasReport(n) ? pct(n.stats.clicked, n.stats.delivered || n.stats.recipients) : "–"}</span>,
    },
    {
      key: "updated",
      header: "Edited",
      align: "right",
      hideBelow: "lg",
      render: (n) => (
        <time dateTime={n.updatedAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(n.updatedAt, now)}
        </time>
      ),
    },
  ];

  const filtered = Boolean(list.debouncedSearch) || status !== "active";

  return (
    <>
      <PageHeader
        title="Newsletters"
        count={
          mode && mode !== "live" && MODE_COPY[mode] ? (
            <Badge tone="amber" title={MODE_COPY[mode].line}>
              {MODE_COPY[mode].label}
            </Badge>
          ) : undefined
        }
        actions={
          <>
            <ButtonLink href="/admin/newsletters/subscribers" variant="secondary" icon="customers" className="max-sm:hidden">
              Subscribers
            </ButtonLink>
            <Button variant="primary" icon="plus" onClick={() => setPicking(true)}>
              New newsletter
            </Button>
          </>
        }
      />

      <DataTable
        label="Newsletters"
        phoneRow={(n) => ({
          title: n.name,
          aside: hasReport(n) ? `${pct(n.stats.opened, n.stats.delivered || n.stats.recipients)} opened` : undefined,
          sub:
            n.status === "SCHEDULED" && n.scheduledAt
              ? formatDateTime(n.scheduledAt)
              : n.sentAt
                ? `Sent ${formatRelative(n.sentAt, now)}`
                : n.subject || "No subject yet",
          badge: <StatusBadge status={n.status} />,
        })}
        columns={columns}
        rows={query.data?.newsletters}
        getRowKey={(n) => n.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(n) => router.push(`/admin/newsletters/${n.id}`)}
        rowLabel={(n) => `Open ${n.name}`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search newsletters"
            searchLabel="Search newsletters"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl
                label="Show"
                value={status}
                onChange={(v) => list.setFilter("status", v)}
                options={SCOPES.map((s) => ({
                  ...s,
                  count: !counts ? undefined : s.value === "active" ? activeCount : s.value === "SENT" ? counts.SENT + counts.SENDING : counts[s.value],
                }))}
              />
            }
          />
        }
        empty={
          filtered ? (
            <EmptyState icon="search" title="Nothing here with these filters" action={<Button onClick={list.resetFilters}>Show all</Button>} />
          ) : (
            <EmptyState
              icon="mail"
              title="Write your first newsletter"
              description="Start from a trip launch, a journal note or a last-seats nudge, then make it yours."
              action={
                <Button variant="primary" icon="plus" onClick={() => setPicking(true)}>
                  New newsletter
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
            totalPages: query.data.totalPages,
            onPageChange: list.setPage,
            onPageSizeChange: list.setPageSize,
          }
        }
      />

      <TemplatePicker open={picking} onClose={() => setPicking(false)} />
    </>
  );
}
