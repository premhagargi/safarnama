"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { holdsSeats } from "@/lib/booking-status";
import { REFUND_REASONS, displayReasonLabel } from "@/lib/admin/status";
import { errorMessage } from "@/lib/admin/ui/errors";
import { formatInr, pluralize } from "@/lib/admin/ui/format";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Field, Input, Select, Textarea } from "@/components/admin/ui/Field";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { SkeletonLines } from "@/components/admin/ui/Skeleton";
import { DetailList } from "@/components/admin/ui/DetailList";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { checkRefundAmount } from "./refund-validation";
import type { RefundPreview, RefundResult, RefundTarget } from "./types";

type Scope = "full" | "partial";
type Speed = "optimum" | "normal";

const FORM_ID = "refund-form";

export function RefundModal({
  target,
  onClose,
  onCompleted,
}: {
  target: RefundTarget | null;
  onClose: () => void;
  onCompleted: (result: RefundResult) => Promise<void> | void;
}) {
  if (!target) return null;
  // Keyed so every booking starts with a fresh form.
  return <RefundDialog key={target.bookingNumber} target={target} onClose={onClose} onCompleted={onCompleted} />;
}

function RefundDialog({
  target,
  onClose,
  onCompleted,
}: {
  target: RefundTarget;
  onClose: () => void;
  onCompleted: (result: RefundResult) => Promise<void> | void;
}) {
  const [scope, setScope] = useState<Scope>("full");
  const [amountInput, setAmountInput] = useState("");
  const [usedPolicyAmount, setUsedPolicyAmount] = useState(false);
  const [dropouts, setDropouts] = useState(0);
  const [speed, setSpeed] = useState<Speed>("optimum");
  const [reason, setReason] = useState("GUEST_CANCELLATION");
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState(false);

  const preview = useQuery({
    queryKey: ["admin", "refund-preview", target.bookingNumber],
    queryFn: () =>
      api<RefundPreview>("/api/admin/refunds/preview", {
        body: { bookingNumber: target.bookingNumber, reason: "GUEST_CANCELLATION" },
      }),
    staleTime: 0,
    gcTime: 0,
  });

  const intent = useIntentKey();
  const submit = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<RefundResult>("/api/admin/refunds", { body, idempotencyKey: intent.keyFor(body), timeoutMs: 45000 }),
    onSuccess: async (result) => {
      intent.reset();
      await onCompleted(result);
    },
    onError: (err) => toast.error("Refund not issued", { description: errorMessage(err) }),
  });

  const remaining = preview.data?.payment.remainingRefundable ?? 0;
  const quote = preview.data?.quote;
  const stillHoldsSeats = holdsSeats(target.status);
  const check = scope === "partial" ? checkRefundAmount(amountInput, remaining) : null;
  const amount = scope === "full" ? remaining : check?.ok ? check.value : null;
  // A "partial" amount that covers everything left is processed as a full refund.
  const effectivelyFull = scope === "full" || (amount !== null && amount >= remaining);
  const canDropTravellers = scope === "partial" && !effectivelyFull && stillHoldsSeats && target.travellers > 1;
  const canSubmit = Boolean(preview.data) && remaining > 0 && amount !== null && !submit.isPending;

  const applyPolicyAmount = () => {
    if (!quote) return;
    if (quote.finalRefundAmount >= remaining) {
      setScope("full");
      return;
    }
    setScope("partial");
    setAmountInput(String(quote.finalRefundAmount));
    setUsedPolicyAmount(true);
    setTouched(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!canSubmit || amount === null) return;
    const releaseSeats = canDropTravellers ? dropouts : 0;
    if (submit.isPending) return;
    submit.mutate({
      bookingNumber: target.bookingNumber,
      amount,
      speed,
      reason,
      deductionAmount: usedPolicyAmount && !effectivelyFull && quote ? quote.suggestedDeduction : 0,
      travellersDroppingOut: releaseSeats,
      adminNotes: notes.trim() || undefined,
      policyApplied: quote?.tierLabel,
    });
  };

  if (submit.data) {
    const result = submit.data;
    return (
      <Modal
        open
        onClose={onClose}
        title="Refund issued"
        description={`${target.guestName} · ${target.bookingNumber}`}
        footer={
          <Button variant="primary" onClick={onClose} data-autofocus>
            Done
          </Button>
        }
      >
        <div aria-live="polite" className="space-y-4">
          <Callout tone="success" title={`${formatInr(result.refund.amount)} is on its way to the guest`}>
            {result.refund.arn
              ? "The bank reference (ARN) is ready to share with the guest."
              : "The bank reference (ARN) usually arrives within a day; sync it from Refunds."}
          </Callout>
          <DetailList
            items={[
              { label: "Refund number", value: <span className="oxd-num">{result.refund.refundNumber}</span> },
              { label: "Gateway reference", value: result.refund.gatewayRefundId ?? "Pending" },
              { label: "Bank ARN", value: result.refund.arn ?? "Awaiting bank" },
              { label: "Booking status", value: <StatusBadge status={result.booking.status} /> },
              {
                label: "Seats returned to inventory",
                value: result.refund.seatsRestored > 0 ? pluralize(result.refund.seatsRestored, "seat") : "None",
              },
            ]}
          />
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Issue refund"
      description={`${target.guestName} · ${target.bookingNumber}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} variant="primary" loading={submit.isPending} disabled={!canSubmit}>
            {amount !== null ? `Refund ${formatInr(amount)}` : "Refund"}
          </Button>
        </>
      }
    >
      {preview.isLoading ? (
        <div className="space-y-3" role="status" aria-label="Checking refundable balance">
          <SkeletonLines lines={4} />
        </div>
      ) : preview.error || !preview.data || !quote ? (
        <div className="space-y-3">
          <Callout tone="danger" title="Can't refund this booking yet">
            {errorMessage(preview.error, "The refundable balance couldn't be calculated.")}
          </Callout>
          <Button size="sm" icon="refresh" onClick={() => preview.refetch()}>
            Check again
          </Button>
        </div>
      ) : remaining <= 0 ? (
        <Callout tone="info" title="Nothing left to refund">
          Every captured payment on this booking has already been refunded.
        </Callout>
      ) : (
        <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs text-stone-500">Still refundable</span>
              <span className="oxd-num text-xl font-semibold text-stone-900">{formatInr(remaining)}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3 text-[13px]">
              <div className="min-w-0">
                <p className="font-medium text-stone-800">{quote.tierLabel}</p>
                <p className="text-xs text-stone-500">
                  Policy amount {formatInr(quote.finalRefundAmount)}
                  {quote.suggestedDeduction > 0 && <> after a {formatInr(quote.suggestedDeduction)} fee</>}
                  {quote.policyNotes && <> · {quote.policyNotes}</>}
                </p>
              </div>
              <Button size="sm" onClick={applyPolicyAmount}>
                Use policy amount
              </Button>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[13px] font-medium text-stone-800">What are you refunding?</legend>
            <SegmentedControl
              label="Refund scope"
              value={scope}
              onChange={(v) => {
                setScope(v);
                setTouched(false);
              }}
              options={[
                { value: "full", label: "Full remaining balance" },
                { value: "partial", label: "Part of it" },
              ]}
            />
          </fieldset>

          {scope === "partial" && (
            <Field
              label="Amount to refund (₹)"
              hint={`Up to ${formatInr(remaining)}. Paise allowed, e.g. 12500.50.`}
              error={touched && check && !check.ok ? check.error : null}
            >
              {(control) => (
                <Input
                  {...control}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  className="oxd-num"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setUsedPolicyAmount(false);
                  }}
                  onBlur={() => setTouched(true)}
                />
              )}
            </Field>
          )}

          <SeatCopy
            effectivelyFull={effectivelyFull}
            partialChosen={scope === "partial"}
            stillHoldsSeats={stillHoldsSeats}
            travellers={target.travellers}
          />

          {canDropTravellers && (
            <Field
              label="Travellers dropping out"
              hint="Their seats go back on sale; the rest of the group stays booked."
            >
              {(control) => (
                <Select {...control} value={String(dropouts)} onChange={(e) => setDropouts(Number(e.target.value))}>
                  {Array.from({ length: target.travellers }, (_, n) => (
                    <option key={n} value={n}>
                      {n === 0 ? "None — everyone is still travelling" : pluralize(n, "traveller")}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Payout speed">
              {(control) => (
                <Select {...control} value={speed} onChange={(e) => setSpeed(e.target.value as Speed)}>
                  <option value="optimum">Instant (UPI / IMPS)</option>
                  <option value="normal">Standard (5–7 working days)</option>
                </Select>
              )}
            </Field>
            <Field label="Reason">
              {(control) => (
                <Select {...control} value={reason} onChange={(e) => setReason(e.target.value)}>
                  {REFUND_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {displayReasonLabel(r)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <Field label="Internal note" optional hint="Visible to the team only.">
            {(control) => (
              <Textarea {...control} rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            )}
          </Field>
        </form>
      )}
    </Modal>
  );
}

/** Explains what happens to the booking's seats, matching how the API releases them. */
function SeatCopy({
  effectivelyFull,
  partialChosen,
  stillHoldsSeats,
  travellers,
}: {
  effectivelyFull: boolean;
  partialChosen: boolean;
  stillHoldsSeats: boolean;
  travellers: number;
}) {
  if (!stillHoldsSeats) {
    return (
      <Callout tone="info">This booking no longer holds seats, so inventory won&rsquo;t change.</Callout>
    );
  }
  if (effectivelyFull) {
    return (
      <Callout tone="info">
        {partialChosen && "This covers the full remaining balance, so it's processed as a full refund. "}
        All {pluralize(travellers, "seat")} on this booking return to inventory automatically.
      </Callout>
    );
  }
  return null;
}
