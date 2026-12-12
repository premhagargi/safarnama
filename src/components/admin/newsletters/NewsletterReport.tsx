"use client";

/**
 * What happened after a newsletter went out: how far the send got, who
 * opened and clicked, which links worked, and every reader's own row.
 */
import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatCount, formatDateTime } from "@/lib/admin/ui/format";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { Figures } from "@/components/admin/ui/Figures";
import { Tabs, TabPanel } from "@/components/admin/ui/Tabs";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { ButtonLink } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Skeleton } from "@/components/admin/ui/Skeleton";
import { newsletterApi } from "./api";
import { PreviewPane } from "./editor/PreviewPane";
import { MODE_COPY, pct, type NewsletterDetail, type ReportRecipient, type ReportResponse } from "./types";

type View = "activity" | "readers" | "email";

const FILTERS = [
  { value: "delivered", label: "Delivered" },
  { value: "opened", label: "Opened" },
  { value: "not-opened", label: "Didn't open" },
  { value: "clicked", label: "Clicked" },
  { value: "bounced", label: "Bounced" },
  { value: "unsubscribed", label: "Unsubscribed" },
  { value: "complained", label: "Marked as spam" },
  { value: "failed", label: "Failed" },
  { value: "pending", label: "Still sending" },
  { value: "skipped", label: "Skipped" },
];

export function NewsletterReport({ detail }: { detail: NewsletterDetail }) {
  const qc = useQueryClient();
  const [view, setView] = useState<View>("activity");
  const list = useListFilters({ defaultFilters: { filter: "all" }, defaultPageSize: 25 });
  const params = { page: list.page, limit: list.pageSize, filter: list.filters.filter, q: list.debouncedSearch || undefined };

  const report = useQuery({
    queryKey: crmKeys.newsletterReport(detail.id, params),
    queryFn: () => newsletterApi.report(detail.id, params),
    placeholderData: keepPreviousData,
  });
  const sending = (report.data?.newsletter.status ?? detail.status) === "SENDING";

  // While it's going out, push the queue along and refresh the numbers.
  const progress = useQuery({
    queryKey: [...crmKeys.newsletter(detail.id), "progress"],
    queryFn: () => newsletterApi.progress(detail.id),
    enabled: sending,
    refetchInterval: sending ? 4000 : false,
    refetchIntervalInBackground: false,
  });
  const queueDone = progress.data?.progress.status === "SENT";
  useEffect(() => {
    if (progress.dataUpdatedAt) void qc.invalidateQueries({ queryKey: crmKeys.newsletterReport(detail.id, {}).slice(0, 3) });
  }, [progress.dataUpdatedAt, queueDone, qc, detail.id]);

  const r = report.data;
  const s = r?.stats;
  const mode = r?.newsletter.sendMode ?? detail.sendMode;

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-start gap-3">
        <ButtonLink href="/admin/newsletters" variant="ghost" size="sm" icon="arrowLeft" aria-label="All newsletters" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold tracking-tight text-stone-900">{detail.name}</h1>
          <p className="mt-0.5 truncate text-[13px] text-stone-600">{detail.subject}</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={sending ? "SENDING" : detail.status === "ARCHIVED" ? "ARCHIVED" : "SENT"} />
          <span className="oxd-num text-xs text-stone-500">
            {detail.sentAt ? `Sent ${formatDateTime(detail.sentAt)}` : detail.sendStartedAt ? `Started ${formatDateTime(detail.sendStartedAt)}` : ""}
          </span>
        </div>
      </header>

      {mode && mode !== "live" && (
        <Callout tone="info" title={`Sent in ${MODE_COPY[mode].label.toLowerCase()}`}>
          {MODE_COPY[mode].line} The numbers below come from that run.
        </Callout>
      )}

      {sending && <SendProgress progress={progress.data?.progress} />}

      {report.isError && !r ? (
        <ErrorState title="Couldn't load the report" error={report.error} onRetry={() => void report.refetch()} />
      ) : (
        <Figures
          label="Results"
          className="lg:grid-cols-5"
          items={
            s
              ? [
                  { label: "Delivered", value: formatCount(s.delivered), hint: `${pct(s.delivered, s.recipients)} of ${formatCount(s.recipients)}` },
                  { label: "Opened", value: pct(s.opened, s.delivered), hint: `${formatCount(s.opened)} people` },
                  { label: "Clicked", value: pct(s.clicked, s.delivered), hint: `${formatCount(s.clicked)} people` },
                  { label: "Bounced", value: formatCount(s.bounced), hint: s.failed ? `${formatCount(s.failed)} failed to send` : "Addresses that didn't take it" },
                  { label: "Unsubscribed", value: formatCount(s.unsubscribed), hint: s.complained ? `${formatCount(s.complained)} marked it as spam` : pct(s.unsubscribed, s.delivered) },
                ]
              : ["Delivered", "Opened", "Clicked", "Bounced", "Unsubscribed"].map((label) => ({ label, value: <Skeleton className="h-6 w-16" />, hint: <Skeleton className="mt-1 h-3 w-20" /> }))
          }
        />
      )}

      <Tabs
        idBase="nl-report"
        label="Report sections"
        value={view}
        onChange={setView}
        items={[
          { value: "activity", label: "Activity" },
          { value: "readers", label: "Readers", count: r?.stats.recipients },
          { value: "email", label: "Email" },
        ]}
      />

      <TabPanel idBase="nl-report" value="activity">
        {view === "activity" && <Activity report={r} />}
      </TabPanel>
      <TabPanel idBase="nl-report" value="readers">
        {view === "readers" && (
          <DataTable
            label="Readers"
            columns={READER_COLUMNS}
            rows={r?.recipients}
            getRowKey={(x) => x.id}
            isLoading={report.isLoading}
            isFetching={report.isFetching}
            error={report.error}
            onRetry={() => report.refetch()}
            toolbar={
              <ListToolbar
                search={list.searchInput}
                onSearchChange={list.setSearchQuery}
                searchPlaceholder="Email address"
                searchLabel="Search readers"
                onReset={list.resetFilters}
                filters={[
                  { key: "filter", label: "Show", value: list.filters.filter, onChange: (v) => list.setFilter("filter", v), allLabel: "Everyone", options: FILTERS },
                ]}
              />
            }
            empty={<EmptyState icon="search" title="No readers match" description="Try another filter or clear the search." />}
            pagination={
              r && {
                page: r.page,
                pageSize: r.limit,
                total: r.total,
                totalPages: r.totalPages,
                onPageChange: list.setPage,
                onPageSizeChange: list.setPageSize,
              }
            }
          />
        )}
      </TabPanel>
      <TabPanel idBase="nl-report" value="email">
        {view === "email" && (
          <div className="mx-auto w-full max-w-3xl">
            <PreviewPane doc={detail} frameClassName="h-[min(78svh,52rem)]" />
          </div>
        )}
      </TabPanel>
    </div>
  );
}

function SendProgress({ progress }: { progress: { total: number; sent: number; failed: number; skipped: number } | undefined }) {
  const done = progress ? progress.sent + progress.failed + progress.skipped : 0;
  const total = progress?.total ?? 0;
  const share = total ? Math.min(1, done / total) : 0;
  return (
    <section aria-label="Sending" className="grid gap-2 rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="font-medium text-stone-900">Sending</span>
        <span className="oxd-num text-stone-600" aria-live="polite">
          {progress ? `${formatCount(done)} of ${formatCount(total)}` : "Starting"}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <div className="h-full origin-left rounded-full bg-stone-900 transition-transform duration-500 ease-[cubic-bezier(0.2,0,0,1)]" style={{ transform: `scaleX(${share})` }} />
      </div>
      <p className="text-xs text-stone-500">You can leave this page. Sending carries on, and the numbers here update as it goes.</p>
    </section>
  );
}

function Activity({ report }: { report: ReportResponse | undefined }) {
  if (!report) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section aria-labelledby="nl-hours" className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex items-baseline justify-between">
          <h2 id="nl-hours" className="text-sm font-semibold text-stone-900">
            First 48 hours
          </h2>
          <Legend />
        </div>
        <HoursChart hours={report.hours} />
      </section>

      <section aria-labelledby="nl-links" className="rounded-xl border border-stone-200 bg-white p-4">
        <h2 id="nl-links" className="text-sm font-semibold text-stone-900">
          Links people clicked
        </h2>
        {report.links.length === 0 ? (
          <p className="mt-3 text-[13px] text-stone-500">No clicks yet.</p>
        ) : (
          <ol className="mt-3 grid gap-2.5">
            {report.links.slice(0, 8).map((l) => (
              <LinkRow key={l.url} url={l.url} people={l.people} max={report.links[0].people} />
            ))}
          </ol>
        )}
        {report.tests.length > 0 && (
          <>
            <h3 className="mt-6 text-xs font-medium text-stone-600">Test sends</h3>
            <ul className="mt-2 grid gap-1.5 text-[13px]">
              {report.tests.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3">
                  <span className="truncate text-stone-700">{t.email}</span>
                  <span className="oxd-num shrink-0 text-xs text-stone-500">{formatDateTime(t.createdAt)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function Legend() {
  return (
    <span className="flex items-center gap-3 text-xs text-stone-600">
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-[2px] bg-stone-300" /> Opens
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-[2px] bg-brand-crimson" /> Clicks
      </span>
    </span>
  );
}

/** Opens per hour as bars, clicks drawn inside them. Fixed height so nothing jumps. */
function HoursChart({ hours }: { hours: ReportResponse["hours"] }) {
  const W = 480;
  const H = 160;
  const max = Math.max(1, ...hours.map((h) => h.opens));
  const slot = W / Math.max(48, hours.length);
  const peak = useMemo(() => hours.reduce((a, h) => (h.opens > a.opens ? h : a), hours[0] ?? { hour: "", opens: 0, clicks: 0 }), [hours]);
  const total = hours.reduce((a, h) => a + h.opens, 0);
  if (total === 0) {
    return <div className="mt-3 grid h-[11.5rem] place-items-center text-[13px] text-stone-500">No opens yet. They&apos;ll show here hour by hour.</div>;
  }
  return (
    <figure className="mt-3">
      <svg viewBox={`0 0 ${W} ${H + 16}`} className="h-[11.5rem] w-full" role="img" aria-label={`Opens per hour. Busiest hour had ${peak.opens} opens.`}>
        <line x1="0" x2={W} y1={H} y2={H} className="stroke-stone-200" strokeWidth="1" />
        {hours.map((h, i) => {
          const oh = (h.opens / max) * (H - 8);
          const ch = (h.clicks / max) * (H - 8);
          const x = i * slot + slot * 0.15;
          const w = slot * 0.7;
          return (
            <g key={h.hour}>
              <title>{`${new Date(h.hour).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric" })}: ${h.opens} opens, ${h.clicks} clicks`}</title>
              {oh > 0 && <rect x={x} y={H - oh} width={w} height={oh} rx="1.5" className="fill-stone-300" />}
              {ch > 0 && <rect x={x} y={H - ch} width={w} height={ch} rx="1.5" className="fill-brand-crimson" />}
            </g>
          );
        })}
        {[0, 12, 24, 36].map((t) => (
          <text key={t} x={t * slot + 1} y={H + 13} className="fill-stone-500 text-[10px]">
            {t === 0 ? "Send" : `${t}h`}
          </text>
        ))}
      </svg>
    </figure>
  );
}

function LinkRow({ url, people, max }: { url: string; people: number; max: number }) {
  let label = url;
  try {
    const u = new URL(url);
    label = `${u.hostname.replace(/^www\./, "")}${u.pathname === "/" ? "" : u.pathname}`;
  } catch {}
  return (
    <li className="grid gap-1">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="truncate text-stone-800" title={url}>
          {label}
        </span>
        <span className="oxd-num shrink-0 text-stone-600">{formatCount(people)}</span>
      </div>
      <div className="h-1 rounded-full bg-stone-100">
        <div className="h-full rounded-full bg-stone-400" style={{ width: `${Math.max(4, (people / max) * 100)}%` }} />
      </div>
    </li>
  );
}

const when = (iso: string | null) => (iso ? formatDateTime(iso) : "–");

const READER_COLUMNS: Column<ReportRecipient>[] = [
  {
    key: "email",
    header: "Reader",
    render: (x) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-stone-900">{x.email}</p>
        {x.error && <p className="truncate text-xs text-red-700">{x.error}</p>}
      </div>
    ),
  },
  { key: "status", header: "Status", render: (x) => <StatusBadge status={x.unsubscribedAt ? "UNSUBSCRIBED" : x.status} /> },
  { key: "opened", header: "Opened", hideBelow: "md", render: (x) => <span className="oxd-num text-stone-700">{x.openedAt ? `${when(x.openedAt)}${x.openCount > 1 ? ` · ${x.openCount}×` : ""}` : "–"}</span> },
  { key: "clicked", header: "Clicked", hideBelow: "md", render: (x) => <span className="oxd-num text-stone-700">{x.clickedAt ? `${when(x.clickedAt)}${x.clickCount > 1 ? ` · ${x.clickCount}×` : ""}` : "–"}</span> },
  { key: "sent", header: "Sent", hideBelow: "lg", render: (x) => <span className="oxd-num text-stone-500">{when(x.sentAt)}</span> },
];
