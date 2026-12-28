"use client";

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { fetchDbHealth, fetchPaymentHealth } from "@/lib/admin/ui/health";
import { formatCount, formatDateTime } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { SampleBookingsCard } from "@/components/admin/settings/SampleBookingsCard";
import { SampleDocumentsCard } from "@/components/admin/settings/SampleDocumentsCard";
import { SeatRecountCard } from "@/components/admin/settings/SeatRecountCard";
import { TestDataCard } from "@/components/admin/settings/TestDataCard";
import { BottomBarCard } from "@/components/admin/settings/BottomBarCard";
import { LoadingArea } from "@/components/admin/ui/Spinner";

async function fetchSystemHealth() {
  const [db, payment] = await Promise.all([fetchDbHealth(), fetchPaymentHealth()]);
  return { db, payment, checkedAt: new Date().toISOString() };
}

function ServiceRow({ name, ok, detail }: { name: string; ok: boolean; detail: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-stone-900">{name}</p>
        <p className="mt-0.5 text-xs text-stone-500">{detail}</p>
      </div>
      <Badge tone={ok ? "green" : "red"} dot>
        {ok ? "Operational" : "Down"}
      </Badge>
    </li>
  );
}

export default function AdminSettingsPage() {
  const query = useQuery({ queryKey: crmKeys.systemHealth(), queryFn: fetchSystemHealth });
  const data = query.data;
  const paymentMode = data?.payment.mode === "live" ? "Live mode" : data?.payment.mode === "test" ? "Test mode" : "Mode unknown";

  return (
    <>
      <PageHeader title="Settings" description="Infrastructure status, your phone’s bottom bar and how access to this console is protected." />

      <Card>
        <CardHeader
          title="Services"
          description={data ? `Checked ${formatDateTime(data.checkedAt)}` : "Checking…"}
          action={
            <Button size="sm" icon="refresh" loading={query.isFetching} onClick={() => query.refetch()}>
              Check again
            </Button>
          }
        />
        {!data ? (
          <CardBody>
            <LoadingArea label="Checking services" className="min-h-36" />
          </CardBody>
        ) : (
          <ul className="divide-y divide-stone-100" aria-live="polite">
            <ServiceRow
              name="Database"
              ok={data.db.ok}
              detail={
                data.db.ok
                  ? `${data.db.latencyMs ?? "—"} ms · ${formatCount(data.db.counts?.bookings ?? 0)} bookings · ${formatCount(data.db.counts?.users ?? 0)} users`
                  : data.db.reason ?? "Not responding"
              }
            />
            <ServiceRow
              name="Payment gateway (Razorpay)"
              ok={data.payment.ok}
              detail={
                data.payment.ok
                  ? `${paymentMode} · webhook ${data.payment.webhookSecretConfigured ? "configured" : "not configured"}`
                  : data.payment.reason ?? "Not configured"
              }
            />
          </ul>
        )}
      </Card>

      <BottomBarCard />

      <SeatRecountCard />

      <TestDataCard />

      <SampleBookingsCard />

      <SampleDocumentsCard />

      <Card>
        <CardHeader title="Access control" />
        <CardBody>
          <p className="max-w-2xl text-[13px] leading-relaxed text-stone-600">
            Every admin action requires a signed session cookie for an <strong className="font-medium text-stone-800">Admin</strong> or{" "}
            <strong className="font-medium text-stone-800">Super admin</strong> account. Payment identifiers are only shown to super
            admins, and CSV exports are sanitised so spreadsheet formulas can&apos;t run.
          </p>
        </CardBody>
      </Card>
    </>
  );
}
