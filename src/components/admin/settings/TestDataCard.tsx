"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { pluralize } from "@/lib/admin/ui/format";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Modal } from "@/components/admin/ui/Modal";
import { Icon } from "@/components/admin/ui/Icon";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { LoadingArea } from "@/components/admin/ui/Spinner";
import type { TestDataPreview } from "@/lib/test-data";

const ENDPOINT = "/api/admin/test-data";

type Removed = { bookings: number; payments: number; refunds: number; tickets: number; accounts: number; seatsFixed: number | null };

/**
 * Shows what automated test runs left behind (bookings, tickets and accounts on
 * made-up addresses) and what stays, and removes the test rows on one confirmed press.
 * Super admins only; for anyone else the card doesn't render.
 */
export function TestDataCard() {
  const qc = useQueryClient();
  const preview = useQuery({
    queryKey: crmKeys.testData(),
    queryFn: () => api<TestDataPreview>(ENDPOINT),
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const intent = useIntentKey();

  if (preview.error instanceof ApiError && preview.error.status === 403) return null;

  const remove = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const res = await api<TestDataPreview & { removed: Removed }>(ENDPOINT, {
        method: "DELETE",
        idempotencyKey: intent.keyFor("remove"),
        timeoutMs: 60_000,
      });
      intent.reset();
      setConfirming(false);
      qc.setQueryData<TestDataPreview>(crmKeys.testData(), { remove: res.remove, keep: res.keep });
      // Every list, count and seat number in the CRM reads these rows.
      void qc.invalidateQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "test-data" });
      toast.success(`Removed ${pluralize(res.removed.bookings, "test booking")} and ${pluralize(res.removed.tickets, "ticket")}`);
    } catch (e) {
      setFailure(errorMessage(e, "Couldn't remove the test data. Check again before retrying."));
      void preview.refetch();
    } finally {
      setBusy(false);
    }
  };

  const data = preview.data;
  const r = data?.remove;
  const nothing = r ? r.bookings + r.tickets + r.accounts === 0 : false;

  return (
    <Card>
      <CardHeader
        title="Test data"
        description="Bookings, tickets and accounts that automated test runs made on addresses such as @test.com and @example.com. Anything on a real address stays."
      />
      <CardBody>
        {preview.error ? (
          <Callout tone="danger" title="Couldn't check for test data">
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => preview.refetch()}>
              Try again
            </button>
          </Callout>
        ) : !data || !r ? (
          <LoadingArea label="Checking for test data" className="min-h-24" />
        ) : (
          <div className="space-y-5">
            {nothing ? (
              <p className="flex items-center gap-2 text-[13px] text-stone-700">
                <Icon name="checkCircle" size={16} className="shrink-0 text-emerald-600" />
                No test data left. Everything in the CRM came from a real address.
              </p>
            ) : (
              <p className="max-w-2xl text-[13px] leading-relaxed text-stone-700">
                Test runs left{" "}
                <span className="font-medium text-stone-900">{pluralize(r.bookings, "booking")}</span>,{" "}
                <span className="font-medium text-stone-900">{pluralize(r.tickets, "ticket")}</span>,{" "}
                {pluralize(r.refunds, "refund")} and {pluralize(r.accounts, "customer account")}. Removing them also puts each
                departure&apos;s seat count back in line.
              </p>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <KeepList
                title={`${pluralize(data.keep.bookings, "booking")} stay`}
                empty="No bookings on real addresses."
                more={data.keep.bookings - data.keep.bookingList.length}
                rows={data.keep.bookingList.map((b) => ({ key: b.bookingNumber, main: b.trip, sub: `${b.bookingNumber} · ${b.name}`, status: b.status }))}
              />
              <KeepList
                title={`${pluralize(data.keep.tickets, "ticket")} stay`}
                empty="No tickets on real addresses."
                more={data.keep.tickets - data.keep.ticketList.length}
                rows={data.keep.ticketList.map((t) => ({ key: t.ticketNumber, main: t.subject, sub: `${t.ticketNumber} · ${t.name}`, status: t.status }))}
              />
            </div>

            {failure && <Callout tone="danger">{failure}</Callout>}
            {!nothing && (
              <Button variant="danger-soft" onClick={() => setConfirming(true)}>
                Remove test data
              </Button>
            )}
          </div>
        )}
      </CardBody>

      <Modal
        open={confirming}
        onClose={() => !busy && setConfirming(false)}
        size="sm"
        tone="danger"
        title="Remove the test data?"
        description={
          r
            ? `${pluralize(r.bookings, "booking")}, ${pluralize(r.tickets, "ticket")}, ${pluralize(r.refunds, "refund")} and ${pluralize(r.accounts, "customer account")} on test addresses go for good. Bookings and tickets on real addresses aren't touched.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
              Keep it
            </Button>
            <Button variant="danger" loading={busy} onClick={remove}>
              Remove
            </Button>
          </>
        }
      />
    </Card>
  );
}

type Row = { key: string; main: string; sub: string; status: string };

function KeepList({ title, rows, empty, more }: { title: string; rows: Row[]; empty: string; more: number }) {
  return (
    <section className="min-w-0 rounded-lg border border-stone-200">
      <h3 className="border-b border-stone-200 bg-stone-50 px-3.5 py-2 text-[12px] font-medium text-stone-700">{title}</h3>
      {rows.length === 0 ? (
        <p className="px-3.5 py-3 text-[13px] text-stone-600">{empty}</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {rows.map((row) => (
            <li key={row.key} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
              <span className="min-w-0">
                <span className="block truncate font-medium text-stone-900">{row.main}</span>
                <span className="block truncate text-[12px] text-stone-600">{row.sub}</span>
              </span>
              <StatusBadge status={row.status} />
            </li>
          ))}
          {more > 0 && <li className="px-3.5 py-2 text-[12px] text-stone-600">and {more} more</li>}
        </ul>
      )}
    </section>
  );
}
