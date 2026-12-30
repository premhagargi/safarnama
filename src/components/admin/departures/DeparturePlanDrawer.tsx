"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { formatDate, formatInr } from "@/lib/admin/ui/format";
import { Drawer } from "@/components/admin/ui/Drawer";
import { DrawerSection } from "@/components/admin/ui/DetailList";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/admin/ui/Field";
import { Button } from "@/components/admin/ui/Button";
import { Figures } from "@/components/admin/ui/Figures";
import { Callout } from "@/components/admin/ui/Callout";
import { LoadingArea } from "@/components/admin/ui/Spinner";
import type { DepartureRow } from "@/lib/admin/departures";
import type { Margin } from "@/lib/admin/suppliers";
import { BelowMinimumSection } from "./BelowMinimumSection";

type Cost = { id: string; label: string; amount: number; perPerson: boolean; paidOn: string | null; supplier: { id: string; name: string } | null };
type Plan = { ready: boolean; host: { hostName: string; hostPhone: string | null; briefing: string | null } | null; costs: Cost[]; margin: Margin | null };
type SupplierOption = { id: string; name: string };

const EMPTY_COST = { label: "", amount: "", perPerson: false, supplierId: "" };

/** One departure's host and briefing, and (for whoever handles money) its costs and margin. */
export function DeparturePlanDrawer({ departure, onClose }: { departure: DepartureRow | null; onClose: () => void }) {
  const qc = useQueryClient();
  const id = departure?.id ?? "";
  const key = ["admin", "departure-plan", id] as const;
  const plan = useQuery({ queryKey: key, enabled: !!departure, queryFn: () => api<Plan>(`/api/admin/departures/${encodeURIComponent(id)}/plan/`) });
  const suppliers = useQuery({
    queryKey: ["admin", "suppliers"] as const,
    enabled: !!departure && !!plan.data?.margin,
    queryFn: () => api<{ ready: boolean; suppliers: SupplierOption[] }>("/api/admin/suppliers/"),
  });

  const [host, setHost] = useState({ hostName: "", hostPhone: "", briefing: "" });
  const [cost, setCost] = useState(EMPTY_COST);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setProblem(null);
    setCost(EMPTY_COST);
    const h = plan.data?.host;
    setHost({ hostName: h?.hostName ?? "", hostPhone: h?.hostPhone ?? "", briefing: h?.briefing ?? "" });
  }, [plan.data, id]);

  const run = async (what: string, call: () => Promise<unknown>, done: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(what);
    setProblem(null);
    try {
      await call();
      toast.success(done);
      await qc.invalidateQueries({ queryKey: key });
      return true;
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Couldn't save. Try again.");
      return false;
    } finally {
      setBusy(null);
    }
  };
  const base = `/api/admin/departures/${encodeURIComponent(id)}/plan/`;

  /** Copies the host's private link; replace first makes every older link stop opening. */
  const hostLink = async (replace: boolean) => {
    if (busy) return;
    setBusy(replace ? "relink" : "link");
    setProblem(null);
    try {
      const { url } = await api<{ url: string }>(`/api/admin/departures/${encodeURIComponent(id)}/host-link/`, { body: { replace } });
      try {
        await navigator.clipboard.writeText(url);
        toast.success(replace ? "New link copied. The old one no longer opens." : "Host link copied");
      } catch {
        // Clipboard can be blocked (an older browser, no focus): show it to copy by hand.
        window.prompt("Copy the host link", url);
      }
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Couldn't make the link. Try again.");
    } finally {
      setBusy(null);
    }
  };
  const m = plan.data?.margin;

  return (
    <Drawer
      open={!!departure}
      onClose={onClose}
      title={departure?.tripName ?? ""}
      subtitle={departure ? `${formatDate(departure.start)} to ${formatDate(departure.end)} · ${departure.sold} of ${departure.capacity} seats sold` : undefined}
      size="lg"
    >
      {/* Front and centre when a date is short of its minimum; at the end otherwise. */}
      {departure?.state === "below_minimum" ? <BelowMinimumSection departureId={departure.id} /> : null}
      {!plan.data ? (
        <LoadingArea label="Loading the departure" className="min-h-40" />
      ) : !plan.data.ready ? (
        <Callout tone="warning">Hosts and costs start once docs/db/2026-12-30-add-suppliers.sql has run in Supabase.</Callout>
      ) : (
        <>
          <DrawerSection title="Host">
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run("host", () => api(base, { method: "POST", body: { host } }), "Host saved");
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name">{(p) => <Input {...p} value={host.hostName} onChange={(e) => setHost({ ...host, hostName: e.target.value })} />}</Field>
                <Field label="Phone" optional>{(p) => <Input {...p} type="tel" value={host.hostPhone} onChange={(e) => setHost({ ...host, hostPhone: e.target.value })} />}</Field>
              </div>
              <Field label="Briefing" optional hint="Meeting point, rooming, guests to look out for. The host reads this before the trip.">
                {(p) => <Textarea {...p} rows={4} value={host.briefing} onChange={(e) => setHost({ ...host, briefing: e.target.value })} />}
              </Field>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" size="sm" variant="primary" loading={busy === "host"}>
                  Save host
                </Button>
                {plan.data.host?.hostPhone ? (
                  <>
                    <Button type="button" size="sm" variant="secondary" icon="copy" loading={busy === "link"} onClick={() => void hostLink(false)}>
                      Copy host link
                    </Button>
                    <Button type="button" size="sm" variant="ghost" loading={busy === "relink"} onClick={() => void hostLink(true)}>
                      Replace link
                    </Button>
                  </>
                ) : null}
              </div>
              {plan.data.host?.hostPhone ? (
                <p className="text-xs text-stone-500">
                  The host link opens their travellers, rooms and emergency contacts on their phone, with no sign-in, until three days after the trip. Send it to {plan.data.host.hostPhone} only. Replace it if it went to anyone else.
                </p>
              ) : null}
            </form>
          </DrawerSection>

          {m ? (
            <>
              <DrawerSection title="Margin">
                <Figures
                  label="Margin"
                  items={[
                    { label: "Revenue before GST", value: formatInr(m.revenue), hint: `${m.travellers} travellers confirmed` },
                    { label: "Costs", value: formatInr(m.costs), hint: m.unpaidCosts ? `${formatInr(m.unpaidCosts)} still to pay` : "All paid" },
                    { label: "Margin", value: formatInr(m.margin) },
                    { label: "Margin %", value: m.marginPct === null ? "—" : `${m.marginPct}%` },
                  ]}
                />
              </DrawerSection>

              <DrawerSection title="Costs" flush>
                {plan.data.costs.length ? (
                  <ul className="divide-y divide-stone-100">
                    {plan.data.costs.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] text-stone-900">{c.label}</p>
                          <p className="text-xs text-stone-500">
                            {[c.supplier?.name, c.perPerson ? `${formatInr(c.amount)} a traveller` : null, c.paidOn ? `Paid ${formatDate(c.paidOn)}` : "Not paid"].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="mr-2 text-[13px] tabular-nums text-stone-900">{formatInr(c.perPerson ? c.amount * (m.travellers || 0) : c.amount)}</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={busy === `paid:${c.id}`}
                            onClick={() => run(`paid:${c.id}`, () => api(base, { method: "PATCH", body: { costId: c.id, paid: !c.paidOn } }), c.paidOn ? "Marked not paid" : "Marked paid")}
                          >
                            {c.paidOn ? "Undo paid" : "Mark paid"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon="trash"
                            aria-label={`Remove ${c.label}`}
                            loading={busy === `del:${c.id}`}
                            onClick={() => run(`del:${c.id}`, () => api(`${base}?costId=${encodeURIComponent(c.id)}`, { method: "DELETE" }), "Cost removed")}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 text-[13px] text-stone-500 sm:px-5">No costs yet. Add the stay, transport and guide so the margin is real.</p>
                )}
                <form
                  className="mt-3 grid gap-3 px-4 sm:grid-cols-[1fr_8rem] sm:px-5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(
                      "cost",
                      () => api(base, { method: "POST", body: { cost: { ...cost, amount: Number(cost.amount), supplierId: cost.supplierId || null } } }),
                      "Cost added"
                    ).then((saved) => saved && setCost(EMPTY_COST));
                  }}
                >
                  <Field label="What for">{(p) => <Input {...p} value={cost.label} placeholder="Hotel, 4 nights" onChange={(e) => setCost({ ...cost, label: e.target.value })} />}</Field>
                  <Field label="Amount (₹)">{(p) => <Input {...p} inputMode="decimal" value={cost.amount} onChange={(e) => setCost({ ...cost, amount: e.target.value })} />}</Field>
                  <Field label="Supplier" optional>
                    {(p) => (
                      <Select {...p} value={cost.supplierId} loading={suppliers.isLoading} onChange={(e) => setCost({ ...cost, supplierId: e.target.value })}>
                        <option value="">None</option>
                        {(suppliers.data?.suppliers ?? []).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <div className="flex items-end justify-between gap-3">
                    <Checkbox label="Per traveller" checked={cost.perPerson} onChange={(e) => setCost({ ...cost, perPerson: e.target.checked })} />
                    <Button type="submit" size="sm" variant="secondary" icon="plus" loading={busy === "cost"}>
                      Add
                    </Button>
                  </div>
                </form>
              </DrawerSection>
            </>
          ) : null}
          {problem ? (
            <p role="alert" className="mt-3 text-[13px] font-medium text-red-700">
              {problem}
            </p>
          ) : null}
        </>
      )}
      {departure && departure.state !== "past" && departure.state !== "below_minimum" ? <BelowMinimumSection departureId={departure.id} /> : null}
    </Drawer>
  );
}
