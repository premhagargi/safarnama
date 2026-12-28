"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { HouseIcon as Icon } from "@/components/ui/house-icons/HouseIcon";
import { api, ApiError } from "@/lib/client-api";
import { useSession } from "@/lib/scout-session";
import type { InvoiceParty, InvoiceView } from "@/lib/invoice/types";
import { EmptyState, LoadError } from "../ui";

const money = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inr = (n: number) => `₹${money.format(n)}`;
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const date = (iso: string) => day.format(new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso));
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)}%`;

const CLOSED = new Set(["CANCELLED", "EXPIRED", "REFUND_PENDING", "REFUNDED"]);

function useInvoice(bookingNumber: string) {
  const { me } = useSession();
  return useQuery({
    queryKey: ["customer", "invoice", bookingNumber],
    queryFn: () => api<InvoiceView>(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/invoice`),
    enabled: !!me,
    retry: (count, e) => !(e instanceof ApiError && (e.status === 404 || e.status === 409)) && count < 2,
  });
}

/* ── Small pieces ────────────────────────────────────────────────────── */

function Label({ children }: { children: ReactNode }) {
  return <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-ink-muted">{children}</p>;
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-6 sm:justify-end">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="tnum min-w-[9.5rem] text-right font-semibold text-ink">{children}</dd>
    </div>
  );
}

function Party({ party, extra }: { party: InvoiceParty; extra?: ReactNode }) {
  return (
    <div className="grid gap-0.5 text-[0.8125rem] leading-relaxed text-ink-soft">
      <p className="text-[0.9375rem] font-semibold text-ink">{party.name}</p>
      {party.tradeName ? <p>{party.tradeName}</p> : null}
      {party.addressLines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      {party.gstin ? (
        <p>
          GSTIN <span className="tnum font-medium text-ink">{party.gstin}</span>
        </p>
      ) : null}
      {party.pan ? (
        <p>
          PAN <span className="tnum font-medium text-ink">{party.pan}</span>
        </p>
      ) : null}
      {party.state ? (
        <p>
          State {party.state.name} ({party.state.code})
        </p>
      ) : null}
      {extra}
    </div>
  );
}

function SumRow({ label, value, strong }: { label: ReactNode; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-6 py-1.5 ${strong ? "text-base font-semibold text-ink" : "text-ink-soft"}`}>
      <dt>{label}</dt>
      <dd className="tnum text-right text-ink">{value}</dd>
    </div>
  );
}

/* ── The document ────────────────────────────────────────────────────── */

export function InvoiceDocument({ view }: { view: InvoiceView }) {
  const { invoice: inv, account, provisional } = view;
  const isTax = inv.kind === "TAX_INVOICE";
  const tax = inv.tax;
  const closed = CLOSED.has(account.status);
  const paidInFull = !closed && account.balanceDue === 0 && account.received >= inv.total;

  return (
    <article
      aria-label={isTax ? `Tax invoice ${inv.number}` : `Payment receipt for booking ${inv.bookingNumber}`}
      className="invoice-sheet mx-auto w-full max-w-[210mm] rounded-3xl border border-paper-line bg-white p-6 text-ink shadow-xs sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
    >
      {/* Header: who issued it, and what it is */}
      <header className="grid gap-8 sm:grid-cols-[1fr_auto] sm:items-start">
        <div className="grid gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-dark.png" alt={inv.seller.tradeName ?? inv.seller.name} width={2000} height={750} className="h-11 w-auto self-start" style={{ aspectRatio: "2000 / 750" }} />
          <Party party={inv.seller} />
        </div>
        <div className="grid gap-4 sm:justify-items-end">
          <div className="flex items-center gap-3 sm:flex-row-reverse">
            <h1 className="font-[family-name:var(--font-display)] text-[2rem] font-medium leading-none tracking-tight">
              {isTax ? "Tax invoice" : "Payment receipt"}
            </h1>
            {closed ? (
              <span className="rounded-full border border-paper-line px-2.5 py-0.5 text-xs font-semibold text-ink-muted">Trip cancelled</span>
            ) : null}
          </div>
          <dl className="grid gap-1 text-[0.8125rem]">
            {provisional ? null : <Meta label={isTax ? "Invoice no." : "Receipt no."}>{inv.number}</Meta>}
            <Meta label={isTax ? "Invoice date" : "Date"}>{date(inv.issuedAt)}</Meta>
            <Meta label="Booking ref.">{inv.bookingNumber}</Meta>
            <Meta label="Booked on">{date(inv.bookedAt)}</Meta>
          </dl>
        </div>
      </header>

      {/* Who it's for, and what was bought */}
      <section className="mt-8 grid gap-6 border-t border-paper-line pt-6 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label>Billed to</Label>
          <Party
            party={inv.buyer}
            extra={
              <>
                {inv.buyer.email ? <p className="break-all">{inv.buyer.email}</p> : null}
                {inv.buyer.phone ? <p className="tnum">{inv.buyer.phone}</p> : null}
              </>
            }
          />
          {isTax && inv.placeOfSupply ? (
            <p className="mt-1 text-[0.8125rem] text-ink-soft">
              Place of supply <span className="font-medium text-ink">{inv.placeOfSupply.name} ({inv.placeOfSupply.code})</span>
            </p>
          ) : null}
        </div>
        <div className="grid content-start gap-2">
          <Label>Trip</Label>
          <div className="grid gap-0.5 text-[0.8125rem] leading-relaxed text-ink-soft">
            <p className="text-[0.9375rem] font-semibold text-ink">{inv.trip.name}</p>
            {inv.trip.start && inv.trip.end ? (
              <p>
                {date(inv.trip.start)} to {date(inv.trip.end)}
              </p>
            ) : null}
            {inv.trip.origin ? <p>Departing from {inv.trip.origin}</p> : null}
            <p>
              {inv.trip.travellers} {inv.trip.travellers === 1 ? "traveller" : "travellers"}
              {inv.trip.room ? `, ${inv.trip.room.toLowerCase()}` : ""}
            </p>
            <p>{inv.trip.guests.join(", ")}</p>
          </div>
        </div>
      </section>

      {/* Line items: a table on wide screens and paper, stacked on phones */}
      <section className="mt-8" aria-label="Items">
        <table className="hidden w-full border-collapse text-[0.8125rem] sm:table print:table">
          <thead>
            <tr className="border-y border-ink/80 text-left text-ink">
              <th scope="col" className="py-2.5 pr-4 font-semibold">Description</th>
              {isTax ? <th scope="col" className="py-2.5 pr-4 font-semibold">SAC</th> : null}
              <th scope="col" className="py-2.5 pr-4 text-right font-semibold">Qty</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-semibold">{isTax ? "Rate" : "Price each"}</th>
              <th scope="col" className="py-2.5 text-right font-semibold">{isTax ? "Taxable value" : "Amount"}</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i} className="border-b border-paper-line align-top">
                <td className="py-3 pr-4">
                  <p className="font-semibold text-ink">{l.description}</p>
                  <p className="mt-0.5 text-ink-soft">{l.detail}</p>
                </td>
                {isTax ? <td className="tnum py-3 pr-4 text-ink-soft">{l.sac}</td> : null}
                <td className="tnum py-3 pr-4 text-right">{l.quantity}</td>
                <td className="tnum py-3 pr-4 text-right">{inr(l.rate)}</td>
                <td className="tnum py-3 text-right font-semibold">{inr(l.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <ul className="grid border-y border-ink/80 sm:hidden print:hidden">
          {inv.lines.map((l, i) => (
            <li key={i} className="grid gap-1 py-3 text-[0.8125rem]">
              <p className="font-semibold text-ink">{l.description}</p>
              <p className="text-ink-soft">{l.detail}</p>
              <p className="tnum flex justify-between text-ink-soft">
                <span>
                  {l.quantity} × {inr(l.rate)}
                  {isTax && l.sac ? ` · SAC ${l.sac}` : ""}
                </span>
                <span className="font-semibold text-ink">{inr(l.amount)}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Totals */}
      <section className="mt-4 grid gap-4 sm:grid-cols-[1fr_minmax(16rem,20rem)] sm:gap-10">
        <div className="order-2 grid content-start gap-1 sm:order-1">
          <Label>Amount in words</Label>
          <p className="text-[0.8125rem] font-medium text-ink">{inv.totalInWords}</p>
        </div>
        <dl className="order-1 text-[0.8125rem] sm:order-2">
          {tax ? (
            <>
              <SumRow label="Taxable value" value={inr(tax.taxable)} />
              {tax.mode === "intra" ? (
                <>
                  <SumRow label={`CGST at ${pct(tax.rate / 2)}`} value={inr(tax.cgst)} />
                  <SumRow label={`SGST at ${pct(tax.rate / 2)}`} value={inr(tax.sgst)} />
                </>
              ) : (
                <SumRow label={`IGST at ${pct(tax.rate)}`} value={inr(tax.igst)} />
              )}
            </>
          ) : null}
          <div className="mt-1 border-t border-ink/80 pt-1">
            <SumRow label={isTax ? "Invoice total" : "Total, taxes included"} value={inr(inv.total)} strong />
          </div>
        </dl>
      </section>

      {/* Money received against this booking, read fresh */}
      <section className="mt-10 grid gap-3 border-t border-paper-line pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Label>Payments</Label>
          {paidInFull ? <p className="text-[0.8125rem] font-semibold text-ok-paper">Paid in full</p> : null}
        </div>
        <ul className="grid divide-y divide-paper-line text-[0.8125rem]">
          {account.payments.map((p, i) => (
            <li key={`p${i}`} className="grid grid-cols-[1fr_auto] gap-x-6 py-2">
              <span className="text-ink">
                {date(p.date)} · {p.method}
              </span>
              <span className="tnum text-right font-medium text-ink">{inr(p.amount)}</span>
              {p.reference ? <span className="tnum col-span-2 break-all text-ink-muted">Ref. {p.reference}</span> : null}
            </li>
          ))}
          {account.refunds.map((r, i) => (
            <li key={`r${i}`} className="grid grid-cols-[1fr_auto] gap-x-6 py-2">
              <span className="text-ink">
                {date(r.date)} · Refund, {r.status.toLowerCase()}
              </span>
              <span className="tnum text-right font-medium text-ink">−{inr(r.amount)}</span>
              {r.reference ? <span className="tnum col-span-2 break-all text-ink-muted">Bank ref. {r.reference}</span> : null}
            </li>
          ))}
        </ul>
        <dl className="ml-auto w-full text-[0.8125rem] sm:max-w-[20rem]">
          <SumRow label="Received" value={inr(account.received)} />
          {account.refunded > 0 ? <SumRow label="Refunded" value={`−${inr(account.refunded)}`} /> : null}
          {account.balanceDue > 0 ? (
            <div className="mt-1 border-t border-paper-line pt-1">
              <SumRow label="Balance due" value={inr(account.balanceDue)} strong />
            </div>
          ) : null}
        </dl>
      </section>

      {/* Fine print */}
      <footer className="mt-10 grid gap-1.5 border-t border-paper-line pt-5 text-[0.75rem] leading-relaxed text-ink-muted">
        {isTax && tax ? (
          <p>Trip prices include GST at {pct(tax.rate)}. Tax is not payable on reverse charge.</p>
        ) : (
          <p>This receipt confirms money received for your booking. It is not a tax invoice.</p>
        )}
        <p>This is a computer-generated document and needs no signature.</p>
        <p className="text-ink-soft">
          {[inv.seller.email, inv.seller.phone, inv.seller.website].filter(Boolean).join("  ·  ")}
        </p>
      </footer>
    </article>
  );
}

/* ── The page ────────────────────────────────────────────────────────── */

function SheetSkeleton() {
  return (
    <div role="status" aria-label="Loading invoice" className="mx-auto w-full max-w-[210mm] rounded-3xl border border-paper-line bg-white p-6 sm:p-10">
      <div className="grid gap-8 sm:grid-cols-[1fr_auto]">
        <div className="grid gap-3">
          <div className="h-11 w-32 animate-pulse rounded-lg bg-paper-100" />
          <div className="h-3 w-56 animate-pulse rounded bg-paper-100" />
          <div className="h-3 w-44 animate-pulse rounded bg-paper-100" />
        </div>
        <div className="grid gap-3 sm:justify-items-end">
          <div className="h-8 w-44 animate-pulse rounded-lg bg-paper-100" />
          <div className="h-3 w-48 animate-pulse rounded bg-paper-100" />
          <div className="h-3 w-40 animate-pulse rounded bg-paper-100" />
        </div>
      </div>
      <div className="mt-10 h-24 animate-pulse rounded-xl bg-paper-50" />
      <div className="mt-6 h-20 animate-pulse rounded-xl bg-paper-50" />
      <div className="mt-6 ml-auto h-24 w-72 max-w-full animate-pulse rounded-xl bg-paper-50" />
    </div>
  );
}

export function TripInvoice({ bookingNumber }: { bookingNumber: string }) {
  const { data, isPending, isError, error, isFetching, refetch } = useInvoice(bookingNumber);
  const back = `/account/trips/${encodeURIComponent(bookingNumber)}/`;
  const notPaid = error instanceof ApiError && error.code === "NOT_PAID";
  const notFound = error instanceof ApiError && error.status === 404;

  return (
    <div className="grid gap-5">
      {/* A4 page, small margins, and colours kept when printed. */}
      <style>{`@page { size: A4; margin: 14mm; } @media print { .invoice-sheet { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>

      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={back} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink">
          <Icon name="arrowLeft" size={16} />
          Back to booking
        </Link>
        <button type="button" onClick={() => window.print()} disabled={!data} className="btn btn-crimson disabled:opacity-50">
          <Icon name="print" size={18} />
          Print or save as PDF
        </button>
      </div>

      {data ? (
        <InvoiceDocument view={data} />
      ) : isPending ? (
        <SheetSkeleton />
      ) : notPaid ? (
        <EmptyState icon="invoice" title="No invoice yet" text="Your invoice appears here as soon as your payment is received.">
          <Link href={back} className="btn btn-ghost-paper">Back to booking</Link>
        </EmptyState>
      ) : notFound ? (
        <EmptyState icon="document" title="Booking not found" text="This booking is not on your account.">
          <Link href="/account/trips/" className="btn btn-crimson">See your trips</Link>
        </EmptyState>
      ) : isError ? (
        <LoadError what="this invoice" error={error} retrying={isFetching} onRetry={() => void refetch()} />
      ) : null}
    </div>
  );
}
