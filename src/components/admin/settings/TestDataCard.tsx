"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { pluralize } from "@/lib/admin/ui/format";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Modal } from "@/components/admin/ui/Modal";
import { Badge } from "@/components/admin/ui/Badge";
import { LoadingArea } from "@/components/admin/ui/Spinner";
import type { AddressLine, TestDataPreview } from "@/lib/test-data";

const ENDPOINT = "/api/admin/test-data";

type Removed = { bookings: number; payments: number; refunds: number; tickets: number; accounts: number; seatsFixed: number | null };

/**
 * Lists every address with bookings or tickets, ticks the real-looking ones to
 * keep, and removes the rest (with payments, refunds and invoices) on one
 * confirmed press. Super admins only; for anyone else the card doesn't render.
 */
export function TestDataCard() {
  const qc = useQueryClient();
  const preview = useQuery({
    queryKey: crmKeys.testData(),
    queryFn: () => api<TestDataPreview>(ENDPOINT),
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });
  // Unticked by the team; null means "follow the default" (real-looking addresses kept).
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const intent = useIntentKey();

  const addresses = useMemo(() => preview.data?.addresses ?? [], [preview.data]);
  const kept = (a: AddressLine) => picked[a.email] ?? !a.test;
  const keepList = addresses.filter(kept);
  const goList = addresses.filter((a) => !kept(a));
  const sum = (list: AddressLine[], k: "bookings" | "tickets") => list.reduce((n, a) => n + a[k], 0);
  const go = { bookings: sum(goList, "bookings"), tickets: sum(goList, "tickets") };

  if (preview.error instanceof ApiError && preview.error.status === 403) return null;

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    const body = { keep: keepList.map((a) => a.email) };
    try {
      const res = await api<TestDataPreview & { removed: Removed }>(ENDPOINT, {
        method: "DELETE",
        body,
        idempotencyKey: intent.keyFor(body),
        timeoutMs: 60_000,
      });
      intent.reset();
      setConfirming(false);
      setPicked({});
      qc.setQueryData<TestDataPreview>(crmKeys.testData(), { addresses: res.addresses, totals: res.totals });
      // Every list, count and seat number in the CRM reads these rows.
      void qc.invalidateQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "test-data" });
      toast.success(`Removed ${pluralize(res.removed.bookings, "booking")} and ${pluralize(res.removed.tickets, "ticket")}`);
    } catch (e) {
      reportIfSessionExpired(e);
      setConfirming(false);
      setFailure(errorMessage(e, "Couldn't remove them. Some may be gone already, so check the list before trying again."));
      void preview.refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Clean up for a demo"
        description="Every address with bookings or tickets. Tick the ones to keep; bookings and tickets on the others go, with their payments, refunds and invoices. Made-up test addresses start unticked."
      />
      <CardBody>
        {preview.error && !preview.data ? (
          <Callout tone="danger" title="Couldn't load the addresses">
            {errorMessage(preview.error)}{" "}
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => preview.refetch()}>
              Try again
            </button>
          </Callout>
        ) : !preview.data ? (
          <LoadingArea label="Loading addresses" className="min-h-24" />
        ) : addresses.length === 0 ? (
          <p className="text-[13px] text-stone-700">No bookings or tickets yet.</p>
        ) : (
          <div className="space-y-4">
            <div className="max-w-3xl overflow-hidden rounded-lg border border-stone-200">
              <div className="max-h-[26rem] overflow-y-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="sticky top-0 z-[1] border-b border-stone-200 bg-stone-50 text-[12px] text-stone-600">
                    <tr>
                      <th scope="col" className="w-12 px-3.5 py-2 font-medium">Keep</th>
                      <th scope="col" className="px-2 py-2 font-medium">Address</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-medium">Bookings</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-medium">Tickets</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {addresses.map((a) => {
                      const on = kept(a);
                      const id = `keep-${a.email}`;
                      return (
                        <tr key={a.email} className={on ? undefined : "text-stone-500"}>
                          <td className="px-3.5 py-2.5 align-top">
                            <input
                              id={id}
                              type="checkbox"
                              className="h-4 w-4 accent-stone-900"
                              checked={on}
                              disabled={busy}
                              onChange={(e) => setPicked((p) => ({ ...p, [a.email]: e.target.checked }))}
                            />
                          </td>
                          <td className="min-w-0 px-2 py-2.5">
                            <label htmlFor={id} className="block cursor-pointer">
                              <span className={on ? "block truncate font-medium text-stone-900" : "block truncate"}>{a.email}</span>
                              <span className="flex items-center gap-2 text-[12px] text-stone-600">
                                <span className="truncate">{a.name}</span>
                                {a.test && <Badge tone="neutral">Test address</Badge>}
                              </span>
                            </label>
                          </td>
                          <td className="px-3.5 py-2.5 text-right align-top tabular-nums">{a.bookings}</td>
                          <td className="px-3.5 py-2.5 text-right align-top tabular-nums">{a.tickets}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="max-w-3xl text-[13px] leading-relaxed text-stone-700">
              Keeping <span className="font-medium text-stone-900">{pluralize(sum(keepList, "bookings"), "booking")}</span> and{" "}
              <span className="font-medium text-stone-900">{pluralize(sum(keepList, "tickets"), "ticket")}</span> on{" "}
              {pluralize(keepList.length, "address", "addresses")}. Removing {pluralize(go.bookings, "booking")} and{" "}
              {pluralize(go.tickets, "ticket")}.
            </p>

            {failure && <Callout tone="danger">{failure}</Callout>}
            <Button
              variant="danger-soft"
              disabled={keepList.length === 0 || go.bookings + go.tickets === 0}
              onClick={() => setConfirming(true)}
            >
              Remove the rest
            </Button>
          </div>
        )}
      </CardBody>

      <Modal
        open={confirming}
        busy={busy}
        onClose={() => setConfirming(false)}
        size="sm"
        tone="danger"
        title="Remove them for good?"
        description={`${pluralize(go.bookings, "booking")} and ${pluralize(go.tickets, "ticket")} on ${pluralize(goList.length, "address", "addresses")} go, with their payments, refunds and invoices. This can't be undone. Seat counts are fixed after.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
              Keep them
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
