"use client";

import { useState } from "react";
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
import { Icon } from "@/components/admin/ui/Icon";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type Counts = { available: number; onHold: number };
type Line = { slug: string; name: string; city: string | null; seatsTotal: number; now: Counts; should: Counts };
type Check = { count: number; lines: Line[] };

const ENDPOINT = "/api/admin/seat-recount";
const SHOWN = 5;

/**
 * Checks each departure's free and held seat counters against its bookings and
 * repairs them on one press. Any CRM account can use it; it only rewrites counters to match bookings.
 */
export function SeatRecountCard() {
  const qc = useQueryClient();
  const check = useQuery({
    queryKey: crmKeys.seatRecount(),
    queryFn: () => api<Check>(ENDPOINT),
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const intent = useIntentKey();

  if (check.error instanceof ApiError && check.error.status === 403) return null;

  const fix = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const res = await api<Check & { fixed: number; skipped: number }>(ENDPOINT, {
        method: "POST",
        idempotencyKey: intent.keyFor("fix"),
        timeoutMs: 60_000,
      });
      intent.reset();
      qc.setQueryData<Check>(crmKeys.seatRecount(), { count: res.count, lines: res.lines });
      // Dashboard and booking screens read these counters too.
      void qc.invalidateQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "seat-recount" });
      if (res.skipped > 0) {
        toast.message(`Fixed ${pluralize(res.fixed, "departure")}`, {
          description: `${pluralize(res.skipped, "departure")} took a booking while fixing. Press Fix again to finish.`,
        });
      } else {
        toast.success(`Fixed ${pluralize(res.fixed, "departure")}`);
      }
    } catch (e) {
      reportIfSessionExpired(e);
      setFailure(errorMessage(e, "Couldn't fix the seat counts. Nothing was changed. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const data = check.data;

  return (
    <Card>
      <CardHeader
        title="Seat counts"
        description="Compares each departure's free and held seats with its bookings. Seats sold outside the site, as set in the trip data, stay taken."
      />
      <CardBody>
        {check.error && !check.data ? (
          <Callout tone="danger" title="Couldn't check the seat counts">
            {errorMessage(check.error)}{" "}
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => check.refetch()}>
              Try again
            </button>
          </Callout>
        ) : !data ? (
          <LoadingArea label="Checking seat counts" className="min-h-24" />
        ) : data.count === 0 ? (
          <p className="flex items-center gap-2 text-[13px] text-stone-700">
            <Icon name="checkCircle" size={16} className="shrink-0 text-emerald-600" />
            Every departure&apos;s seat count matches its bookings.
          </p>
        ) : (
          <div className="space-y-4">
            <p className="max-w-2xl text-[13px] leading-relaxed text-stone-700">
              <span className="font-medium text-stone-900">{pluralize(data.count, "departure")}</span>{" "}
              {data.count === 1 ? "shows" : "show"} a seat count that doesn&apos;t match {data.count === 1 ? "its" : "their"} bookings, so
              guests may see the wrong number of seats left. Fixing only changes these counters; bookings aren&apos;t touched.
            </p>
            <DriftTable lines={data.lines.slice(0, SHOWN)} />
            {data.count > SHOWN && (
              <p className="text-[12px] text-stone-600">and {pluralize(data.count - SHOWN, "more departure")}</p>
            )}
            {failure && <Callout tone="danger">{failure}</Callout>}
            <Button variant="primary" loading={busy} onClick={fix}>
              Fix {pluralize(data.count, "departure")}
            </Button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function DriftTable({ lines }: { lines: Line[] }) {
  return (
    <div className="max-w-2xl overflow-x-auto rounded-lg border border-stone-200">
      <table className="w-full min-w-[30rem] text-left text-[13px]">
        <thead className="border-b border-stone-200 bg-stone-50 text-[12px] text-stone-600">
          <tr>
            <th scope="col" className="px-3.5 py-2 font-medium">Departure</th>
            <th scope="col" className="px-3.5 py-2 text-right font-medium">Seats left</th>
            <th scope="col" className="px-3.5 py-2 text-right font-medium">On hold</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {lines.map((l) => (
            <tr key={l.slug}>
              <td className="px-3.5 py-2.5">
                <span className="font-medium text-stone-900">{l.name}</span>
                {l.city && !/\bfrom\b/i.test(l.name) && <span className="text-stone-600"> · from {titleCase(l.city)}</span>}
              </td>
              <Change from={l.now.available} to={l.should.available} />
              <Change from={l.now.onHold} to={l.should.onHold} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Change({ from, to }: { from: number; to: number }) {
  if (from === to) return <td className="px-3.5 py-2.5 text-right tabular-nums text-stone-600">{to}</td>;
  return (
    <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums">
      <span className="text-stone-500 line-through decoration-stone-400">{from}</span>
      <span className="sr-only"> becomes </span>
      <Icon name="arrowRight" size={12} className="mx-1.5 inline-block align-[-1px] text-stone-400" />
      <span className="font-medium text-stone-900">{to}</span>
    </td>
  );
}

function titleCase(slug: string): string {
  return slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}
