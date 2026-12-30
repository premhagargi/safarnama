"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { formatInr } from "@/lib/admin/ui/format";
import { DrawerSection } from "@/components/admin/ui/DetailList";
import { Button } from "@/components/admin/ui/Button";
import { Select } from "@/components/admin/ui/Field";
import { LoadingArea } from "@/components/admin/ui/Spinner";
import type { CityRow } from "@/lib/admin/below-minimum";

type Outcome = { moved?: number; travellers?: number; cancelled?: number; refunded?: number; refundedAmount?: number; payBackByHand?: string[]; failed?: string[] };

/**
 * A city that won't reach its minimum, handled as the cancellation policy says:
 * move its guests to another city of the same date at our cost, or cancel and
 * refund them in full. Each asks once more before it runs.
 */
export function BelowMinimumSection({ departureId }: { departureId: string }) {
  const qc = useQueryClient();
  const url = `/api/admin/departures/${encodeURIComponent(departureId)}/below-minimum/`;
  const key = ["admin", "below-minimum", departureId] as const;
  const q = useQuery({ queryKey: key, queryFn: () => api<{ cities: CityRow[] }>(url) });
  const [target, setTarget] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState<{ city: string; action: "move" | "cancel" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const cities = q.data?.cities ?? [];
  const run = async (city: string, action: "move" | "cancel") => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const body = action === "move" ? { action, from: city, to: target[city] ?? cities.find((c) => c.city !== city)?.city } : { action, city };
      const out = await api<Outcome>(url, { body });
      if (action === "move") toast.success(`Moved ${out.moved} bookings, ${out.travellers} travellers`);
      else {
        const extra = [out.payBackByHand?.length ? `${out.payBackByHand.length} paid outside the gateway: pay them back by hand` : null, out.failed?.length ? `${out.failed.length} refunds refused` : null].filter(Boolean).join(". ");
        toast.success(`Cancelled ${out.cancelled} bookings, ${formatInr(out.refundedAmount ?? 0)} refunded`, extra ? { description: extra } : undefined);
        if (out.failed?.length) setProblem(out.failed.join(" · "));
      }
      setConfirming(null);
      await Promise.all([qc.invalidateQueries({ queryKey: key }), qc.invalidateQueries({ queryKey: ["admin"] })]);
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Couldn't do that. Nothing changed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerSection title="If a city doesn't fill">
      {!q.data ? (
        <LoadingArea label="Loading the cities" className="min-h-16" />
      ) : (
        <div className="grid gap-3">
          <p className="text-xs text-stone-500">
            The policy promises guests a move onto another city&rsquo;s departure at our cost, or a full refund. Tell them first; this sends nothing.
          </p>
          <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
            {cities.map((c) => {
              const others = cities.filter((o) => o.city !== c.city);
              const asking = confirming?.city === c.city ? confirming.action : null;
              return (
                <li key={c.city} className="grid gap-2 px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[13px] font-medium text-stone-900">{c.cityName}</p>
                    <p className={`text-xs tabular-nums ${c.travellers < c.minimum ? "text-red-700" : "text-stone-500"}`}>
                      {c.travellers} of {c.minimum} minimum · {c.bookings} {c.bookings === 1 ? "booking" : "bookings"}, {c.paidBookings} paid
                    </p>
                  </div>
                  {c.bookings > 0 ? (
                    asking ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] text-stone-700">
                          {asking === "move"
                            ? `Move all ${c.bookings} to ${cities.find((o) => o.city === (target[c.city] ?? others[0]?.city))?.cityName}, at the same price?`
                            : `End all ${c.bookings} and refund ${c.paidBookings} in full?`}
                        </p>
                        <Button size="sm" variant={asking === "cancel" ? "danger" : "primary"} loading={busy} onClick={() => void run(c.city, asking)}>
                          {asking === "move" ? "Move them" : "Cancel and refund"}
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>
                          Keep as is
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {others.length ? (
                          <>
                            <Select
                              aria-label={`Move ${c.cityName} guests to`}
                              value={target[c.city] ?? others[0].city}
                              onChange={(e) => setTarget({ ...target, [c.city]: e.target.value })}
                              className="w-auto"
                            >
                              {others.map((o) => (
                                <option key={o.city} value={o.city}>
                                  {o.cityName}
                                </option>
                              ))}
                            </Select>
                            <Button size="sm" variant="secondary" onClick={() => setConfirming({ city: c.city, action: "move" })}>
                              Move guests
                            </Button>
                          </>
                        ) : null}
                        <Button size="sm" variant="danger-soft" onClick={() => setConfirming({ city: c.city, action: "cancel" })}>
                          Cancel and refund
                        </Button>
                      </div>
                    )
                  ) : null}
                </li>
              );
            })}
          </ul>
          {problem ? (
            <p role="alert" className="text-[13px] font-medium text-red-700">
              {problem}
            </p>
          ) : null}
        </div>
      )}
    </DrawerSection>
  );
}
