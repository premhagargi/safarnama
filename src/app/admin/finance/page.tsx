"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { formatInr } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { Figures } from "@/components/admin/ui/Figures";
import { Card, CardHeader } from "@/components/admin/ui/Card";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { DownloadButton } from "@/components/admin/ui/DownloadButton";
import type { MonthRow } from "@/lib/admin/finance";

const monthName = (m: string) => new Date(`${m}-01T00:00:00+05:30`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

/** Indian financial year that today falls in, as from/to days. */
function financialYear() {
  const now = new Date();
  const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return { from: `${y}-04-01`, to: `${y + 1}-03-31`, label: `FY ${String(y).slice(2)}-${String(y + 1).slice(2)}` };
}

/** Money in and out by month, real money only, and the registers the accountant asks for. */
export default function FinancePage() {
  const query = useQuery({ queryKey: ["admin", "finance"] as const, queryFn: () => api<{ months: MonthRow[] }>("/api/admin/finance/") });
  const months = query.data?.months;
  const fy = financialYear();
  const total = (k: keyof MonthRow) => (months ?? []).reduce((s, m) => s + Number(m[k]), 0);
  const demo = total("demoReceived");

  const columns: Column<MonthRow>[] = [
    { key: "month", header: "Month", render: (m) => <span className="font-medium text-stone-900">{monthName(m.month)}</span> },
    { key: "received", header: "Received", align: "right", render: (m) => <span className="tabular-nums">{formatInr(m.received)}</span> },
    { key: "refunded", header: "Refunded", align: "right", hideBelow: "sm", render: (m) => <span className="tabular-nums text-stone-600">{formatInr(m.refunded)}</span> },
    { key: "net", header: "Net", align: "right", render: (m) => <span className="tabular-nums font-medium">{formatInr(m.net)}</span> },
    { key: "seats", header: "Seats sold", align: "right", hideBelow: "md", render: (m) => <span className="tabular-nums text-stone-600">{m.seatsSold}</span> },
  ];
  const register = (kind: string, what: string, label: string) => (
    <DownloadButton href={`/api/admin/finance/export/?register=${kind}&from=${fy.from}&to=${fy.to}`} fallbackName={`onex-${kind}.csv`} what={what} size="sm">
      {label}
    </DownloadButton>
  );

  return (
    <>
      <PageHeader title="Finance" />
      <Figures
        label="Last 12 months"
        items={[
          { label: "Received", value: formatInr(total("received")) },
          { label: "Refunded", value: formatInr(total("refunded")) },
          { label: "Net", value: formatInr(total("net")) },
          { label: "Seats sold", value: String(total("seatsSold")) },
        ]}
      />
      {demo > 0 ? (
        <p className="text-[13px] text-stone-500">
          Demo checkout recorded {formatInr(demo)} that moved no money. It&rsquo;s left out of every figure here.
        </p>
      ) : null}
      <Card>
        <CardHeader
          title={`Registers for ${fy.label}`}
          description="For your accountant. Each download is logged."
          action={
            <span className="flex flex-wrap gap-2">
              {register("payments", "the payments register", "Payments")}
              {register("refunds", "the refunds register", "Refunds")}
              {register("invoices", "the invoice and GST register", "Invoices and GST")}
            </span>
          }
        />
      </Card>
      <DataTable
        label="Money by month"
        columns={columns}
        rows={months ? [...months].reverse() : undefined}
        getRowKey={(m) => m.month}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        empty={<EmptyState title="No money yet" description="Payments and refunds show here by month." />}
        phoneRow={(m) => ({ title: monthName(m.month), aside: <span className="tabular-nums">{formatInr(m.net)}</span>, sub: `${formatInr(m.received)} in, ${formatInr(m.refunded)} back` })}
      />
    </>
  );
}
