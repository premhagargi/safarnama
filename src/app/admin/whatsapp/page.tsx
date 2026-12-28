"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { api } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { plainText } from "@/lib/admin/ui/errors";
import { formatCount, formatDateTime } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Icon } from "@/components/admin/ui/Icon";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { Field, Select } from "@/components/admin/ui/Field";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { WA_STATUS, lastEvent, type WhatsAppList, type WhatsAppMessageView } from "@/components/admin/whatsapp/types";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type Setup = {
  mode: "sandbox" | "test" | "live";
  tablesReady: boolean;
  missing: string[];
  testNumbers: { index: number; label: string }[];
  webhookUrl: string;
  reminderUrl: string;
  templates: { name: string; label: string; body: string; params: string[] }[];
  last7Days: Partial<Record<WhatsAppMessageView["status"], number>>;
  optedIn: number;
};

const MODE = {
  sandbox: { label: "Not connected", tone: "neutral" as const },
  test: { label: "Test mode", tone: "amber" as const },
  live: { label: "Live", tone: "green" as const },
};

type Scope = "all" | "FAILED" | "SKIPPED" | "DELIVERED_OR_READ";
const SCOPES: Array<{ value: Scope; label: string }> = [
  { value: "all", label: "All" },
  { value: "DELIVERED_OR_READ", label: "Delivered" },
  { value: "FAILED", label: "Failed" },
  { value: "SKIPPED", label: "Not sent" },
];
const KINDS = [
  { value: "BOOKING_CONFIRMED", label: "Booking confirmed" },
  { value: "PAYMENT_REMINDER", label: "Payment reminder" },
  { value: "TICKET_REPLY", label: "Support reply" },
  { value: "TICKET_CLOSED", label: "Support request resolved" },
  { value: "TEST", label: "Test message" },
];

export default function WhatsAppPage() {
  const setup = useQuery({ queryKey: crmKeys.whatsappSetup(), queryFn: () => api<Setup>("/api/admin/whatsapp") });

  return (
    <div className="grid gap-6">
      <PageHeader
        title="WhatsApp"
      />
      {setup.isPending ? (
        <Card>
          <CardBody>
            <LoadingArea label="Checking WhatsApp setup" className="min-h-28" />
          </CardBody>
        </Card>
      ) : !setup.data ? (
        <Card>
          <ErrorState title="Couldn't check the WhatsApp setup" error={setup.error} onRetry={() => setup.refetch()} />
        </Card>
      ) : (
        <SetupCard setup={setup.data} />
      )}
      <MessageLog />
    </div>
  );
}

function SetupCard({ setup }: { setup: Setup }) {
  const mode = MODE[setup.mode];
  const delivered = (setup.last7Days.DELIVERED ?? 0) + (setup.last7Days.READ ?? 0);
  const failed = setup.last7Days.FAILED ?? 0;
  const sent = delivered + failed + (setup.last7Days.SENT ?? 0);

  return (
    <Card>
      <CardHeader
        title="Connection"
        description={
          setup.mode === "live"
            ? "Opted-in guests get messages"
            : setup.mode === "test"
              ? "Only your test numbers get messages"
              : "Nothing is sent yet, only recorded"
        }
        action={
          <Badge tone={mode.tone} dot>
            {mode.label}
          </Badge>
        }
      />
      <CardBody className="grid gap-4">
        {!setup.tablesReady && (
          <Callout tone="warning" title="One database update first">
            Run prisma db push once, so WhatsApp can keep its records and remember who opted in.
          </Callout>
        )}

        <dl className="grid grid-cols-3 gap-3">
          {[
            { label: "Sent, 7 days", value: formatCount(sent) },
            { label: "Reached guest", value: formatCount(delivered) },
            { label: "Opted in", value: formatCount(setup.optedIn) },
          ].map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="truncate text-xs text-stone-500">{f.label}</dt>
              <dd className="oxd-num mt-0.5 text-[17px] font-semibold text-stone-900">{f.value}</dd>
            </div>
          ))}
        </dl>
        {failed > 0 && <p className="text-[13px] font-medium text-red-700">{formatCount(failed)} failed in the last 7 days</p>}

        {setup.mode !== "sandbox" && <TestSender numbers={setup.testNumbers} />}

        <details className="group rounded-xl border border-stone-200">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-[13px] font-medium text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson/40">
            {setup.missing.length > 0 ? `Finish setup: ${setup.missing.length} keys to add` : "Setup in Meta"}
            <Icon name="chevronDown" size={15} className="shrink-0 text-stone-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-5 border-t border-stone-200 px-4 py-4">
            {setup.missing.length > 0 && (
              <div>
                <p className="text-[13px] font-medium text-stone-900">Add in Vercel</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {setup.missing.map((m) => (
                    <li key={m}>
                      <code className="rounded-md bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-stone-800">{m}</code>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <UrlRow
              label="Webhook URL"
              hint="Paste into WhatsApp > Configuration in your Meta app, with WHATSAPP_VERIFY_TOKEN as the verify token. Subscribe to messages."
              url={setup.webhookUrl}
            />
            <UrlRow
              label="Reminder job"
              hint="Holds last 15 minutes, so ask a scheduler such as cron-job.org to call this every 5 minutes with the header Authorization: Bearer and your CRON_SECRET."
              url={setup.reminderUrl}
            />
            <div className="grid gap-3">
              <p className="text-[13px] font-medium text-stone-900">Templates to create</p>
              <p className="-mt-2 text-xs text-stone-600">Category Utility, language English, with these exact names and bodies.</p>
              <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
                {setup.templates.map((t) => (
                  <li key={t.name} className="grid gap-1.5 px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[13px] font-medium text-stone-900">
                        {t.label} <code className="ml-1 font-mono text-xs font-normal text-stone-600">{t.name}</code>
                      </p>
                      <CopyButton value={t.body} label="Copy text" what={`${t.label} template`} />
                    </div>
                    <p className="text-xs leading-relaxed text-stone-700">{t.body}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>
      </CardBody>
    </Card>
  );
}

function UrlRow({ label, hint, url }: { label: string; hint: string; url: string }) {
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium text-stone-900">{label}</p>
        <CopyButton value={url} label="Copy" what={label} />
      </div>
      <code className="block truncate rounded-md bg-stone-50 px-2 py-1.5 font-mono text-xs text-stone-800 ring-1 ring-inset ring-stone-200">{url}</code>
      <p className="text-xs text-stone-600">{hint}</p>
    </div>
  );
}

function TestSender({ numbers }: { numbers: Setup["testNumbers"] }) {
  const qc = useQueryClient();
  const intent = useIntentKey();
  const [pick, setPick] = useState(numbers[0]?.index ?? -1);
  const [result, setResult] = useState<WhatsAppMessageView | null>(null);

  const send = useMutation({
    mutationFn: () =>
      api<{ message: WhatsAppMessageView }>("/api/admin/whatsapp/test", {
        method: "POST",
        body: { number: pick },
        idempotencyKey: intent.keyFor({ number: pick }),
      }),
    onSuccess: async ({ message }) => {
      intent.reset();
      setResult(message);
      if (message.status === "SENT") toast.success("Test message sent", { description: `To ${message.to}. It should arrive in a few seconds.` });
      else toast.error("Test message not sent", { description: plainText(message.reason, "WhatsApp didn't accept it. Check the number and the setup above.") });
      await qc.invalidateQueries({ queryKey: ["admin", "whatsapp"] });
    },
    onError: (e) => toastError("Couldn't send the test message", e),
  });

  if (numbers.length === 0) {
    return (
      <p className="text-[13px] text-stone-700">
        Add your own number to <code className="font-mono text-xs">WHATSAPP_TEST_NUMBERS</code> to send yourself a test message.
      </p>
    );
  }

  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!send.isPending) send.mutate();
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Send a test message to" className="w-56">
          {(control) => (
            <Select {...control} value={pick} onChange={(e) => setPick(Number(e.target.value))}>
              {numbers.map((n) => (
                <option key={n.index} value={n.index}>
                  {n.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button type="submit" icon="send" loading={send.isPending}>
          Send test
        </Button>
      </div>
      <p className="min-h-[1.25rem] text-xs text-stone-600" aria-live="polite">
        {result
          ? result.status === "SENT"
            ? "Sent. Meta's hello_world template should arrive in a few seconds."
            : plainText(result.reason, "WhatsApp didn't accept it. Check the number and the setup above.")
          : "Uses Meta's built-in hello_world template, so it works before your own templates are approved."}
      </p>
    </form>
  );
}

function MessageLog() {
  const list = useListFilters({ defaultFilters: { status: "all", kind: "all" } });
  const status = list.filters.status as Scope;
  const kind = list.filters.kind;
  const params = {
    page: list.page,
    limit: list.pageSize,
    status: status === "all" ? undefined : status,
    kind: kind === "all" ? undefined : kind,
    q: list.debouncedSearch || undefined,
  };
  const query = useQuery({
    queryKey: crmKeys.whatsappMessages(params),
    queryFn: () => {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) if (v !== undefined) sp.set(k, String(v));
      return api<WhatsAppList>(`/api/admin/whatsapp/messages?${sp}`);
    },
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.messages.some((m) => m.status === "QUEUED") ? 3000 : false),
  });
  const filtered = status !== "all" || kind !== "all" || list.debouncedSearch !== "";

  const columns: Column<WhatsAppMessageView>[] = [
    {
      key: "what",
      header: "Message",
      render: (m) => (
        <div className="min-w-0">
          <p className="font-medium text-stone-900">{m.kindLabel}</p>
          <p className="truncate text-xs text-stone-600 oxd-num">{m.bookingNumber ?? m.ticketNumber ?? m.to}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (m) => (
        <div className="min-w-0">
          <Badge tone={WA_STATUS[m.status].tone} dot>
            {WA_STATUS[m.status].label}
          </Badge>
          {m.reason && <p className={`mt-1 max-w-sm text-xs ${m.status === "FAILED" ? "text-red-700" : "text-stone-600"}`}>{m.reason}</p>}
        </div>
      ),
    },
    { key: "to", header: "To", hideBelow: "md", render: (m) => <span className="oxd-num text-stone-700">{m.to}</span> },
    {
      key: "when",
      header: "When",
      hideBelow: "sm",
      align: "right",
      render: (m) => {
        const e = lastEvent(m);
        return (
          <span className="oxd-num text-stone-700">
            {e.verb} {formatDateTime(e.at)}
          </span>
        );
      },
    },
  ];

  return (
    <DataTable
      label="WhatsApp messages"
        phoneRow={(m) => ({
          title: m.kindLabel,
          aside: <span className="text-[12.5px] font-normal text-stone-500">{formatDateTime(lastEvent(m).at)}</span>,
          sub: m.reason ?? m.bookingNumber ?? m.ticketNumber ?? m.to,
          badge: (
            <Badge tone={WA_STATUS[m.status].tone} dot>
              {WA_STATUS[m.status].label}
            </Badge>
          ),
        })}
      columns={columns}
      rows={query.data?.messages}
      getRowKey={(m) => m.id}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => query.refetch()}
      toolbar={
        <ListToolbar
          search={list.searchInput}
          onSearchChange={list.setSearchQuery}
          searchPlaceholder="Search by booking or ticket"
          searchLabel="Search WhatsApp messages"
          onReset={list.resetFilters}
          filters={[
            { key: "kind", label: "Type", value: kind, onChange: (v) => list.setFilter("kind", v), allLabel: "All types", options: KINDS },
          ]}
          scopes={<SegmentedControl label="Show" value={status} onChange={(v) => list.setFilter("status", v)} options={SCOPES} />}
        />
      }
      empty={
        filtered ? (
          <EmptyState icon="search" title="No messages match" action={<Button onClick={list.resetFilters}>Show all messages</Button>} />
        ) : (
          <EmptyState
            icon="message"
            title="No WhatsApp messages yet"
            description="When a guest who ticked the WhatsApp box books, pays late or hears back from support, the message shows here with whether it arrived."
          />
        )
      }
      pagination={
        query.data && {
          page: query.data.pagination.page,
          pageSize: query.data.pagination.limit,
          total: query.data.pagination.total,
          totalPages: query.data.pagination.totalPages,
          onPageChange: list.setPage,
          onPageSizeChange: list.setPageSize,
        }
      }
    />
  );
}
