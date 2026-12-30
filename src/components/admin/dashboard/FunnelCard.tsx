"use client";

import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { formatCount, formatShortDate } from "@/lib/admin/ui/format";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { ErrorState } from "@/components/admin/ui/EmptyState";
import { LoadingArea } from "@/components/admin/ui/Spinner";
import { Callout } from "@/components/admin/ui/Callout";
import type { FunnelRow } from "@/lib/funnel";

type Report = { days: number; ready: boolean; from: string; rows: FunnelRow[] };
type Days = "7" | "30" | "90";

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "–");

/** Where guests drop off, per trip: page, checkout, booking, payment. */
export function FunnelCard() {
  const [days, setDays] = useState<Days>("30");
  const q = useQuery({
    queryKey: ["admin", "funnel", days] as const,
    queryFn: () => api<Report>(`/api/admin/funnel?days=${days}`),
    placeholderData: keepPreviousData,
  });
  const rows = q.data?.rows.filter((r) => r.views + r.checkouts + r.booked > 0) ?? [];
  const total = rows.reduce(
    (t, r) => ({ views: t.views + r.views, checkouts: t.checkouts + r.checkouts, booked: t.booked + r.booked, paid: t.paid + r.paid + r.demoPaid }),
    { views: 0, checkouts: 0, booked: 0, paid: 0 }
  );
  const num = "oxd-num px-3 py-2.5 text-right tabular-nums";

  return (
    <Card aria-labelledby="funnel-title">
      <CardHeader
        id="funnel-title"
        title="From trip page to booking"
        description={q.data ? `Since ${formatShortDate(q.data.from)}. Each browser tab counts once; no cookies.` : undefined}
        action={
          <SegmentedControl
            label="How far back"
            value={days}
            onChange={setDays}
            options={[
              { value: "7", label: "7 days" },
              { value: "30", label: "30 days" },
              { value: "90", label: "90 days" },
            ]}
          />
        }
      />
      {!q.data && q.isLoading ? (
        <CardBody>
          <LoadingArea label="Loading the funnel" className="min-h-32" />
        </CardBody>
      ) : !q.data ? (
        <ErrorState title="Couldn't load the funnel" error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <>
          {!q.data.ready ? (
            <CardBody>
              <Callout tone="warning">Page views and checkouts start counting once docs/db/2026-12-30-add-funnel.sql has run. Bookings below are already real.</Callout>
            </CardBody>
          ) : null}
          {rows.length === 0 ? (
            <CardBody>
              <p className="text-[13px] text-stone-500">Nothing yet in this period.</p>
            </CardBody>
          ) : (
            <div className={`overflow-x-auto transition-opacity ${q.isFetching ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[34rem] text-[13px]">
                <thead className="text-left text-xs text-stone-500">
                  <tr className="border-b border-stone-100">
                    <th className="px-4 py-2 font-medium sm:px-5">Trip</th>
                    <th className="px-3 py-2 text-right font-medium">Page views</th>
                    <th className="px-3 py-2 text-right font-medium">Checkouts</th>
                    <th className="px-3 py-2 text-right font-medium">Booked</th>
                    <th className="px-3 py-2 pr-4 text-right font-medium sm:pr-5">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-900">
                  {rows.map((r) => (
                    <tr key={r.tripSlug}>
                      <td className="max-w-[16rem] truncate px-4 py-2.5 sm:px-5">{r.tripName}</td>
                      <td className={num}>{formatCount(r.views)}</td>
                      <td className={num}>
                        {formatCount(r.checkouts)} <span className="text-stone-400">{pct(r.checkouts, r.views)}</span>
                      </td>
                      <td className={num}>
                        {formatCount(r.booked)} <span className="text-stone-400">{pct(r.booked, r.checkouts)}</span>
                      </td>
                      <td className={`${num} pr-4 sm:pr-5`}>
                        {formatCount(r.paid + r.demoPaid)}
                        {r.demoPaid ? <span className="text-stone-400"> ({formatCount(r.demoPaid)} demo)</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-stone-200 font-medium text-stone-900">
                  <tr>
                    <td className="px-4 py-2.5 sm:px-5">All trips</td>
                    <td className={num}>{formatCount(total.views)}</td>
                    <td className={num}>
                      {formatCount(total.checkouts)} <span className="font-normal text-stone-400">{pct(total.checkouts, total.views)}</span>
                    </td>
                    <td className={num}>
                      {formatCount(total.booked)} <span className="font-normal text-stone-400">{pct(total.booked, total.checkouts)}</span>
                    </td>
                    <td className={`${num} pr-4 sm:pr-5`}>{formatCount(total.paid)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
