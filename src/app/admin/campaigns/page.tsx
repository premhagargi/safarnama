"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatCount, formatInr, pluralize } from "@/lib/admin/ui/format";
import { sourceLabel } from "@/lib/campaign-sources";
import type { CampaignRow } from "@/lib/admin/campaign-report";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DownloadButton } from "@/components/admin/ui/DownloadButton";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { Stat } from "@/components/admin/ui/Stat";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { campaignApi, queryString } from "@/components/admin/campaigns/api";

const PERIODS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
  { value: "all", label: "All time" },
];
const CREDITS = [
  { value: "last", label: "Last visit" },
  { value: "first", label: "First visit" },
];

const num = (n: number) => <span className={`oxd-num ${n ? "text-stone-900" : "text-stone-400"}`}>{formatCount(n)}</span>;

const COLUMNS: Column<CampaignRow>[] = [
  {
    key: "campaign",
    header: "Came from",
    render: (r) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-stone-900">{r.campaign ?? sourceLabel(r.source)}</p>
        <p className="truncate text-xs text-stone-500">
          {r.source === "direct" ? "Typed the address, or we couldn't tell" : r.campaign ? `${sourceLabel(r.source)}, ${r.medium}` : r.medium}
        </p>
      </div>
    ),
  },
  { key: "clicks", header: "Clicks", align: "right", hideBelow: "lg", render: (r) => num(r.clicks) },
  { key: "visits", header: "Visits", align: "right", hideBelow: "md", render: (r) => num(r.visits) },
  { key: "enquiries", header: "Enquiries", align: "right", hideBelow: "sm", render: (r) => num(r.enquiries) },
  {
    key: "bookings",
    header: "Bookings",
    align: "right",
    render: (r) => (
      <>
        {num(r.bookings)}
        {r.bookings > 0 && <span className="block text-xs text-stone-500">{formatCount(r.paidBookings)} paid</span>}
      </>
    ),
  },
  { key: "refunded", header: "Refunded", align: "right", hideBelow: "lg", render: (r) => <span className="oxd-num text-stone-600">{r.refunded ? formatInr(r.refunded) : "—"}</span> },
  { key: "net", header: "Net income", align: "right", render: (r) => <span className="oxd-num font-semibold text-stone-900">{r.paid ? formatInr(r.net) : "—"}</span> },
];

export default function CampaignResultsPage() {
  const list = useListFilters({ defaultFilters: { days: "30", credit: "last", demo: "0" } });
  const params = { days: list.filters.days, credit: list.filters.credit, demo: list.filters.demo === "1" ? "1" : undefined };
  const query = useQuery({ queryKey: crmKeys.campaignReport(params), queryFn: () => campaignApi.report(params), placeholderData: keepPreviousData });
  const t = query.data?.totals;
  const demo = query.data?.demoBookings ?? 0;
  const showingDemo = list.filters.demo === "1";

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Campaign results"
        description="Where visitors came from, and what they booked."
        actions={
          <>
            <DownloadButton href={`/api/admin/campaigns/?${queryString({ ...params, format: "csv" })}`} fallbackName="onex-campaigns.csv" what="the campaign results">
              Download CSV
            </DownloadButton>
            <ButtonLink href="/admin/links" variant="primary" icon="link">
              Campaign links
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Net income" value={t ? formatInr(t.net) : "—"} hint={t?.refunded ? `${formatInr(t.refunded)} refunded` : "Paid, less refunds"} />
        <Stat label="Bookings" value={t ? formatCount(t.bookings) : "—"} hint={t ? `${formatCount(t.paidBookings)} paid` : undefined} />
        <Stat label="Enquiries" value={t ? formatCount(t.enquiries) : "—"} hint="Forms sent on the site" />
        <Stat label="Visits" value={t ? formatCount(t.visits) : "—"} hint="Arrivals, robots left out" />
      </div>

      {demo > 0 && (
        <Callout tone="info" title={showingDemo ? "Demo money is included" : `${pluralize(demo, "demo booking")} left out`}>
          <span className="flex flex-wrap items-center justify-between gap-3">
            {showingDemo
              ? "No real money moved for demo bookings. Leave them out before you judge a campaign."
              : "They were made while payments are in demo mode, so they'd inflate the income."}
            <Button size="sm" variant="secondary" onClick={() => list.setFilter("demo", showingDemo ? "0" : "1")}>
              {showingDemo ? "Leave them out" : "Show them too"}
            </Button>
          </span>
        </Callout>
      )}

      <DataTable
        label="Results by campaign"
        columns={COLUMNS}
        rows={query.data?.rows}
        getRowKey={(r) => r.key}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3 p-3">
            <SegmentedControl label="Period" value={list.filters.days} onChange={(v) => list.setFilter("days", v)} options={PERIODS} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-stone-600">Give credit to the</span>
              <SegmentedControl label="Give credit to" value={list.filters.credit} onChange={(v) => list.setFilter("credit", v)} options={CREDITS} />
            </div>
          </div>
        }
        empty={
          <EmptyState
            icon="activity"
            title="No traffic in this period"
            description="Make a campaign link, share it, and the visits and bookings it brings show up here."
            action={
              <ButtonLink href="/admin/links" variant="primary" icon="plus">
                Make a link
              </ButtonLink>
            }
          />
        }
      />
      <p className="max-w-[75ch] text-xs leading-relaxed text-stone-600">
        Bookings count on the day they were made. Someone who sees an ad on their phone and books on a laptop, or clears their cookies, shows as direct. Scout rewards are worked out separately and never change here.
      </p>
    </div>
  );
}
