"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { errorMessage } from "@/lib/admin/ui/errors";
import { formatInr, pluralize } from "@/lib/admin/ui/format";
import { bookingHref, refundHref, ticketHref } from "@/lib/admin/ui/record-links";
import { Modal } from "@/components/admin/ui/Modal";
import { Field, Input } from "@/components/admin/ui/Field";
import { Button } from "@/components/admin/ui/Button";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Callout } from "@/components/admin/ui/Callout";
import { CustomerLink } from "@/components/admin/customers/CustomerLink";
import type { LookupResult } from "./types";

/** One search box over bookings, refunds and tickets — for a guest on the phone with a reference number. */
export function GuestInspectorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <Inspector onClose={onClose} />;
}

function Inspector({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const lookup = useMutation({
    mutationFn: (q: string) => api<LookupResult>(`/api/admin/lookup?q=${encodeURIComponent(q)}`),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) lookup.mutate(q);
  };

  const result = lookup.data;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Find a booking, refund or ticket"
      description="Paste whatever the guest has: booking or refund number, payment id, bank ARN or email."
    >
      <form onSubmit={submit} className="flex items-end gap-2">
        <Field label="Reference or email" className="flex-1">
          {(control) => (
            <Input
              {...control}
              data-autofocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="OXD-BK-…, OXD-RF-…, pay_…, ARN or guest@email.com"
              autoComplete="off"
            />
          )}
        </Field>
        <Button type="submit" variant="primary" icon="search" loading={lookup.isPending} disabled={!query.trim()}>
          Find
        </Button>
      </form>

      <div aria-live="polite" className="mt-4 space-y-4">
        {lookup.isError && <Callout tone="danger">{errorMessage(lookup.error, "Lookup failed.")}</Callout>}
        {result && result.totalMatches === 0 && (
          <p className="text-[13px] text-stone-500">Nothing matches “{result.query}”. Check the reference and try again.</p>
        )}
        {result && result.totalMatches > 0 && (
          <>
            <p className="text-xs text-stone-500">{pluralize(result.totalMatches, "match", "matches")}</p>
            {result.bookings.length > 0 && (
              <ResultGroup title="Bookings">
                {result.bookings.map((b) => (
                  <ResultRow
                    key={b.id}
                    href={bookingHref(b.bookingNumber)}
                    onNavigate={onClose}
                    primary={b.bookingNumber}
                    secondary={`${b.leadName} · ${b.package.name}`}
                    status={b.status}
                    amount={b.totalAmount}
                    extra={<CustomerLink email={b.leadEmail} label="Customer" />}
                  />
                ))}
              </ResultGroup>
            )}
            {result.refunds.length > 0 && (
              <ResultGroup title="Refunds">
                {result.refunds.map((r) => (
                  <ResultRow
                    key={r.id}
                    href={refundHref(r.refundNumber)}
                    onNavigate={onClose}
                    primary={r.refundNumber}
                    secondary={`${r.leadName} · ARN ${r.arn ?? "pending"}`}
                    status={r.status}
                    amount={r.amount}
                  />
                ))}
              </ResultGroup>
            )}
            {result.tickets.length > 0 && (
              <ResultGroup title="Tickets">
                {result.tickets.map((t) => (
                  <ResultRow
                    key={t.ticketNumber}
                    href={ticketHref(t.ticketNumber)}
                    onNavigate={onClose}
                    primary={t.ticketNumber}
                    secondary={`${t.customerName} · ${t.subject}`}
                    status={t.status}
                  />
                ))}
              </ResultGroup>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function ResultGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-medium text-stone-500">{title}</h3>
      <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">{children}</ul>
    </section>
  );
}

function ResultRow({
  href,
  onNavigate,
  primary,
  secondary,
  status,
  amount,
  extra,
}: {
  href: string;
  onNavigate: () => void;
  primary: string;
  secondary: string;
  status: string;
  amount?: number;
  extra?: ReactNode;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <Link href={href} onClick={onNavigate} className="oxd-num text-[13px] font-medium text-stone-900 hover:underline">
            {primary}
          </Link>
          <StatusBadge status={status} />
        </p>
        <p className="mt-0.5 truncate text-xs text-stone-500">{secondary}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {amount !== undefined && <span className="oxd-num text-[13px] font-medium text-stone-900">{formatInr(amount)}</span>}
        {extra}
      </div>
    </li>
  );
}
