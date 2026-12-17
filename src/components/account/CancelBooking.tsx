"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { REFUND_BANK_DAYS, REFUND_START_DAYS } from "@/lib/cancellation-policy";
import { useIntentKey } from "@/lib/use-intent-key";
import type { CancelQuote } from "@/lib/guest-cancel";
import { Modal, ModalFooter } from "@/components/ui/Modal";

const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** "Cancel booking", with the exact refund shown before anything happens. */
export function CancelBooking({ bookingNumber }: { bookingNumber: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const intent = useIntentKey();
  const url = `/api/user/bookings/${encodeURIComponent(bookingNumber)}/cancel`;
  const query = useQuery({ queryKey: ["cancel-quote", bookingNumber], queryFn: () => api<CancelQuote>(url), enabled: open, staleTime: 0, gcTime: 0, retry: 1 });
  const q = query.data;

  const confirm = async () => {
    if (!q?.allowed || busy) return;
    setBusy(true);
    try {
      await api(url, { body: { expectedRefund: q.refund }, idempotencyKey: intent.keyFor({ bookingNumber, refund: q.refund }), timeoutMs: 45_000 });
      toast.success("Booking cancelled", { description: q.refund > 0 ? `${money(q.refund)} is on its way back to you.` : undefined });
      setOpen(false);
      await qc.invalidateQueries();
    } catch (e) {
      intent.reset();
      toast.error(e instanceof ApiError ? e.message : "We couldn't cancel that. Please try again.");
      await query.refetch();
    } finally {
      setBusy(false);
    }
  };

  const help = `/support?booking=${encodeURIComponent(bookingNumber)}&topic=cancel&from=trip`;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost-paper">
        Cancel booking
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        size="md"
        labelledBy="cancel-title"
        busy={busy}
        header={<h2 id="cancel-title" className="t-title text-ink">Cancel this booking?</h2>}
        footer={
          <ModalFooter layout="between">
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4">
              Keep booking
            </button>
            {q?.allowed ? (
              <button type="button" onClick={confirm} disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-44 disabled:cursor-wait disabled:opacity-70">
                {busy ? "Cancelling" : "Cancel booking"}
              </button>
            ) : q?.askTeam ? (
              <Link href={help} className="btn btn-crimson">
                Send a request
              </Link>
            ) : null}
          </ModalFooter>
        }
      >
        <div className="grid min-h-40 content-start gap-4">
          {query.isPending ? (
            <p className="text-ink-muted">Working out your refund…</p>
          ) : query.isError || !q ? (
            <div className="grid justify-items-start gap-3">
              <p role="alert">We couldn&rsquo;t work out your refund. Nothing has been cancelled.</p>
              <button type="button" onClick={() => void query.refetch()} className="btn btn-ghost-paper">
                Try again
              </button>
            </div>
          ) : !q.allowed ? (
            <p>{q.reason}</p>
          ) : (
            <>
              <p className="text-ink-soft">
                {q.tripName}
                {q.daysLeft !== null ? `, leaving in ${q.daysLeft} ${q.daysLeft === 1 ? "day" : "days"}` : ""}. This can&rsquo;t be undone, and your seats go back on sale.
              </p>
              {q.paid > 0 ? (
                <dl className="divide-y divide-paper-line rounded-2xl bg-paper-100 px-4">
                  <div className="flex justify-between gap-3 py-3">
                    <dt>You paid</dt>
                    <dd className="font-price">{money(q.paid)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-3">
                    <dt>Kept</dt>
                    <dd className="font-price">{money(q.deduction)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-3 font-bold">
                    <dt>You get back</dt>
                    <dd className="font-price">{money(q.refund)}</dd>
                  </div>
                </dl>
              ) : (
                <p>You haven&rsquo;t paid anything, so there&rsquo;s nothing to refund.</p>
              )}
              {q.paid > 0 && (
                <p className="text-sm text-ink-muted">
                  {q.label}.{" "}
                  {q.refund > 0 && `We start the refund within ${REFUND_START_DAYS} working days, to the way you paid. Banks usually take ${REFUND_BANK_DAYS}.`}{" "}
                  <Link href="/policies/cancellation/" target="_blank" className="underline underline-offset-2">
                    Cancellation policy
                  </Link>
                </p>
              )}
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
