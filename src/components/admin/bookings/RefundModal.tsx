"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { holdsSeats } from "@/lib/booking-status";
import { REFUND_REASONS, displayReasonLabel } from "@/lib/admin/status";
import { errorMessage } from "@/lib/admin/ui/errors";
import { toastError } from "@/lib/admin/error-toast";
import { focusFirstErrorIn } from "@/lib/admin/ui/focus-first-error";
import { invalidateCustomerViews } from "@/lib/admin/ui/query-keys";
import { formatInr, pluralize } from "@/lib/admin/ui/format";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Field, Input, Select, Textarea } from "@/components/admin/ui/Field";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { DetailList } from "@/components/admin/ui/DetailList";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { checkRefundAmount } from "./refund-validation";
import { OFFLINE_METHODS, OFFLINE_METHOD_LABELS, REFERENCE_REQUIRED, referenceLabel, type OfflineMethod } from "@/lib/offline-payment-labels";
import type { RefundPreview, RefundResult, RefundTarget } from "./types";
import { LoadingArea } from "@/components/admin/ui/Spinner";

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
  // Resending a failed cancellation refund works like a cancellation: one
  // amount back to the guest, the rest kept as the fee, and the booking ended.
  const resend = target.mode === "resend" ? target.resend ?? null : null;
  const cancelling = target.mode === "cancel" || resend !== null;
  const [scope, setScope] = useState<Scope>(cancelling ? "partial" : "full");
  // In cancel mode a null amount means "the policy amount", filled in once the quote loads.
  const [amountInput, setAmountInput] = useState<string | null>(resend ? String(resend.amount) : cancelling ? null : "");
  const [noRefund, setNoRefund] = useState(false);
  const [dropouts, setDropouts] = useState(0);
  const [speed, setSpeed] = useState<Speed>(resend?.speed === "normal" ? "normal" : "optimum");
  const [reason, setReason] = useState(resend?.reason ?? "GUEST_CANCELLATION");
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState(false);
  // For money that came in by hand: how the team paid the guest back.
  const [backMethod, setBackMethod] = useState<OfflineMethod>("bank_transfer");
  const [backRef, setBackRef] = useState("");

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
      announceRefund(result, target, cancelling);
      await onCompleted(result);
    },
    onError: (err) =>
      toastError(resend ? "Couldn't send the refund again" : cancelling ? "Couldn't cancel and refund" : "Couldn't send the refund", err, {
        state: resend
          ? "The trip stays cancelled and the money still shows as owed."
          : cancelling
            ? "Nothing changed: the booking isn't cancelled and no refund was sent."
            : "No refund was sent.",
        ifUnsure:
          "The answer was lost on the way back, so it may have gone through. Press the button again to find out: the same refund is never sent twice.",
      }),
  });

  const remaining = preview.data?.payment.remainingRefundable ?? 0;
  const offline = preview.data?.payment.offline ?? false;
  const backRefMissing = offline && REFERENCE_REQUIRED.has(backMethod) && !backRef.trim();
  const quote = preview.data?.quote;
  const stillHoldsSeats = holdsSeats(target.status);
  const policyAmount = quote ? Math.max(0, Math.min(quote.finalRefundAmount, remaining)) : 0;
  const amountText = amountInput ?? (quote && policyAmount > 0 ? String(policyAmount) : "");
  const check = scope === "partial" ? checkRefundAmount(amountText, remaining) : null;
  const amount = scope === "full" ? remaining : check?.ok ? check.value : null;
  // A "partial" amount that covers everything left is processed as a full refund.
  const effectivelyFull = scope === "full" || (amount !== null && amount >= remaining);
  const kept = cancelling && amount !== null ? Math.max(0, Math.round((remaining - amount) * 100) / 100) : 0;
  const canDropTravellers = !cancelling && scope === "partial" && !effectivelyFull && stillHoldsSeats && target.travellers > 1;
  const ready = Boolean(preview.data) && remaining > 0;
  const canSubmit = ready && amount !== null && !backRefMissing && !submit.isPending;

  // The cancellation policy only applies when the booking is being cancelled.
  // The amount starts at the policy amount; this puts it back after an edit.
  const showPolicy = cancelling && !resend;
  const offPolicy = showPolicy && scope === "partial" && amountText !== (policyAmount > 0 ? String(policyAmount) : "");
  const resetToPolicy = () => {
    setAmountInput(null);
    setTouched(false);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submit.isPending) return;
    setTouched(true);
    if (!canSubmit || amount === null) {
      focusFirstErrorIn(event);
      return;
    }
    const releaseSeats = canDropTravellers ? dropouts : 0;
    submit.mutate({
      bookingNumber: target.bookingNumber,
      amount,
      speed,
      reason,
      travellersDroppingOut: releaseSeats,
      adminNotes: notes.trim() || (resend ? `Sent again after ${resend.refundNumber} failed at the bank` : undefined),
      policyApplied: showPolicy ? quote?.tierLabel : undefined,
      ...(cancelling ? { cancelBooking: true } : {}),
      ...(offline ? { paidBack: { method: backMethod, reference: backRef.trim() || undefined } } : {}),
    });
  };

  if (noRefund) {
    return <CancelWithoutRefund target={target} paid={preview.data?.payment.remainingRefundable ?? null} onBack={() => setNoRefund(false)} onClose={onClose} />;
  }

  if (submit.data) {
    const result = submit.data;
    const failed = result.refund.status === "FAILED";
    const paidByHand = result.refund.speedProcessed === "offline";
    const demo = Boolean(result.refund.gatewayRefundId?.startsWith("rfnd_demo_"));
    return (
      <Modal
        open
        onClose={onClose}
        title={failed ? "Refund not sent" : resend ? "Refund sent again" : cancelling ? "Booking cancelled" : "Refund issued"}
        description={`${target.guestName} · ${target.bookingNumber}`}
        footer={
          <Button variant="primary" onClick={onClose} data-autofocus>
            Done
          </Button>
        }
      >
        <div aria-live="polite" className="space-y-4">
          {failed ? (
            <Callout tone="danger" title="The gateway refused this refund">
              {result.booking.status === "CANCELLED"
                ? "No money moved. The trip stays cancelled and the guest is still owed the refund."
                : cancelling
                  ? "No money moved and the booking is still confirmed. Try again, or cancel without a refund."
                  : "No money moved. Check the payment in the gateway dashboard before trying again."}
            </Callout>
          ) : (
            <Callout
              tone="success"
              title={paidByHand ? `${formatInr(result.refund.amount)} recorded as paid back` : `${formatInr(result.refund.amount)} is on its way to the guest`}
            >
              {paidByHand
                ? "The refund is complete on the booking."
                : demo
                  ? "Recorded in demo mode. No money moved, so there's no bank reference."
                  : result.refund.arn
                  ? "The bank reference (ARN) is ready to share with the guest."
                  : "The bank reference (ARN) usually arrives within a day; sync it from Refunds."}
            </Callout>
          )}
          <DetailList
            items={[
              { label: "Refund number", value: <span className="oxd-num">{result.refund.refundNumber}</span> },
              ...(paidByHand
                ? [{ label: "Your reference", value: result.refund.arn ?? "None given" }]
                : demo
                  ? []
                  : [
                    { label: "Gateway reference", value: result.refund.gatewayRefundId ?? "Pending" },
                    { label: "Bank ARN", value: result.refund.arn ?? "Awaiting bank" },
                  ]),
              { label: "Booking status", value: <StatusBadge status={result.booking.status} /> },
              {
                label: "Seats returned to inventory",
                value:
                  result.refund.seatsRestored > 0
                    ? pluralize(result.refund.seatsRestored, "seat")
                    : result.booking.status === "REFUND_PENDING"
                      ? "When the bank pays the refund out"
                      : "None",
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
      busy={submit.isPending}
      size="lg"
      tone={cancelling && !resend ? "danger" : "default"}
      title={resend ? "Send the refund again" : cancelling ? "Cancel and refund" : "Issue refund"}
      description={`${target.guestName} · ${target.bookingNumber}`}
      footer={
        <>
          {cancelling && !resend && (
            <Button variant="ghost" className="mr-auto" onClick={() => setNoRefund(true)} disabled={submit.isPending || !preview.data}>
              Cancel without a refund
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} disabled={submit.isPending}>
            {resend ? "Not now" : cancelling ? "Keep booking" : "Close"}
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant={cancelling && !resend ? "danger" : "primary"}
            loading={submit.isPending}
            disabled={!ready || (touched && !canSubmit && !submit.isPending)}
          >
            {resend
              ? amount === null
                ? "Send again"
                : `Send ${formatInr(amount)} again`
              : amount === null
                ? cancelling
                  ? "Cancel and refund"
                  : "Refund"
                : offline
                  ? cancelling
                    ? `Cancel and record ${formatInr(amount)} paid back`
                    : `Record ${formatInr(amount)} paid back`
                  : cancelling
                    ? `Cancel and refund ${formatInr(amount)}`
                    : `Refund ${formatInr(amount)}`}
          </Button>
        </>
      }
    >
      {preview.isLoading ? (
        <LoadingArea label="Checking refundable balance" className="min-h-32" />
      ) : !preview.data || !quote ? (
        <div className="space-y-3">
          <Callout tone="danger" title="Can't refund this booking yet">
            {errorMessage(preview.error, "The refundable balance couldn't be calculated.")}
          </Callout>
          <Button size="sm" icon="refresh" loading={preview.isFetching} onClick={() => preview.refetch()}>
            Check again
          </Button>
        </div>
      ) : remaining <= 0 ? (
        <Callout tone="info" title="Nothing left to refund">
          Every captured payment on this booking has already been refunded.
        </Callout>
      ) : (
        <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-5">
          {offline && (
            <Callout tone="info" title="This payment was recorded by hand">
              It didn&rsquo;t come through the gateway, so it can&rsquo;t be refunded online. Pay the guest back yourself
              first, then record how you did it here.
            </Callout>
          )}
          {resend && (
            <Callout tone="info" title={`Refund ${resend.refundNumber} failed at the bank`}>
              {`It tried to send ${formatInr(resend.amount)}. The trip stays cancelled whatever you send now.`}
            </Callout>
          )}
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs text-stone-500">Still refundable</span>
              <span className="oxd-num text-xl font-semibold text-stone-900">{formatInr(remaining)}</span>
            </div>
            {showPolicy && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3 text-[13px]">
                <div className="min-w-0">
                  <p className="font-medium text-stone-800">{quote.tierLabel}</p>
                  <p className="text-xs text-stone-500">
                    {`The cancellation policy gives back ${formatInr(policyAmount)}`}
                    {remaining - policyAmount > 0 && ` and keeps ${formatInr(Math.round((remaining - policyAmount) * 100) / 100)}`}
                    .
                  </p>
                </div>
                {offPolicy && (
                  <Button size="sm" onClick={resetToPolicy}>
                    Back to {formatInr(policyAmount)}
                  </Button>
                )}
              </div>
            )}
          </div>

          {!cancelling && (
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
          )}

          {scope === "partial" && (
            <Field
              label={cancelling ? "Back to the guest (₹)" : "Amount to refund (₹)"}
              hint={
                cancelling
                  ? amount !== null
                    ? kept > 0
                      ? `${formatInr(kept)} is kept as the cancellation fee.`
                      : "Nothing is kept: the guest gets everything back."
                    : `Up to ${formatInr(remaining)}.`
                  : `Up to ${formatInr(remaining)}. Paise allowed, e.g. 12500.50.`
              }
              error={touched && check && !check.ok ? check.error : null}
            >
              {(control) => (
                <Input
                  {...control}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  className="oxd-num"
                  value={amountText}
                  onChange={(e) => setAmountInput(e.target.value)}
                  onBlur={() => setTouched(true)}
                />
              )}
            </Field>
          )}

          {cancelling && !resend && quote.finalRefundAmount <= 0 && (
            <Callout tone="warning" title="The policy gives nothing back now">
              Refund a goodwill amount, or cancel without a refund and note the policy as the reason.
            </Callout>
          )}

          {!resend && (
          <SeatCopy
            paidByHand={offline}
            cancelling={cancelling}
            effectivelyFull={effectivelyFull}
            partialChosen={scope === "partial"}
            stillHoldsSeats={stillHoldsSeats}
            travellers={target.travellers}
          />
          )}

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

          {offline && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="How you paid it back">
                {(control) => (
                  <Select {...control} value={backMethod} onChange={(e) => setBackMethod(e.target.value as OfflineMethod)}>
                    {OFFLINE_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {OFFLINE_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field
                label={capitalise(referenceLabel(backMethod))}
                optional={!REFERENCE_REQUIRED.has(backMethod)}
                error={touched && backRefMissing ? `Add the ${referenceLabel(backMethod)} so the refund can be traced.` : null}
              >
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="off"
                    maxLength={80}
                    className="oxd-num"
                    value={backRef}
                    onChange={(e) => setBackRef(e.target.value)}
                  />
                )}
              </Field>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {!offline && (
            <Field label="Payout speed">
              {(control) => (
                <Select {...control} value={speed} onChange={(e) => setSpeed(e.target.value as Speed)}>
                  <option value="optimum">Instant (UPI / IMPS)</option>
                  <option value="normal">Standard (5–7 working days)</option>
                </Select>
              )}
            </Field>
            )}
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
  paidByHand,
  cancelling,
  effectivelyFull,
  partialChosen,
  stillHoldsSeats,
  travellers,
}: {
  paidByHand: boolean;
  cancelling: boolean;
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
  if ((cancelling || effectivelyFull) && paidByHand) {
    return (
      <Callout tone="info">
        The booking ends and its {pluralize(travellers, "seat")} go back on sale as soon as you record this.
      </Callout>
    );
  }
  if (cancelling || effectivelyFull) {
    return (
      <Callout tone="info">
        {!cancelling && partialChosen && "This covers the full remaining balance, so it's processed as a full refund. "}
        The booking ends and {travellers === 1 ? "its seat goes" : `its ${pluralize(travellers, "seat")} go`} back on sale once the
        bank pays the refund out. If the bank fails it, the trip stays cancelled, the {travellers === 1 ? "seat goes" : "seats go"} back on
        sale and you can send the refund again.
      </Callout>
    );
  }
  return null;
}

/**
 * Cancelling a paid booking with no money going back: only with a reason the
 * team can stand behind later (non-refundable under the policy, paid back by
 * bank transfer). The reason is kept on the payment's record.
 */
function CancelWithoutRefund({
  target,
  paid,
  onBack,
  onClose,
}: {
  target: RefundTarget;
  paid: number | null;
  onBack: () => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const intent = useIntentKey();
  const trimmed = reason.trim();
  const valid = trimmed.length >= 5;
  const cancel = useMutation({
    mutationFn: (body: { status: "CANCELLED"; noRefundReason: string }) =>
      api(`/api/admin/bookings/${encodeURIComponent(target.bookingNumber)}`, { method: "PATCH", body, idempotencyKey: intent.keyFor(body) }),
    onSuccess: async () => {
      intent.reset();
      toast.success(`${target.bookingNumber} cancelled for ${target.guestName}`, {
        description: `No refund was sent and the ${pluralize(target.travellers, "seat")} are back on sale. The reason is on the payment record.`,
      });
      await Promise.all([qc.invalidateQueries({ queryKey: ["admin"] }), invalidateCustomerViews(qc)]);
      onClose();
    },
    onError: (e) =>
      toastError(`Couldn't cancel ${target.bookingNumber}`, e, {
        state: "Nothing changed: the booking isn't cancelled and its seats are still held.",
        ifUnsure: "The answer was lost on the way back, so it may have been cancelled. Press Cancel booking again to find out: it won't cancel twice.",
      }),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cancel.isPending) return;
    setTouched(true);
    if (!valid) {
      focusFirstErrorIn(event);
      return;
    }
    cancel.mutate({ status: "CANCELLED", noRefundReason: trimmed });
  };

  return (
    <Modal
      open
      onClose={onClose}
      busy={cancel.isPending}
      size="md"
      tone="danger"
      title="Cancel without a refund?"
      description={`${target.guestName} · ${target.bookingNumber}`}
      footer={
        <>
          <Button variant="ghost" className="mr-auto" icon="arrowLeft" onClick={onBack} disabled={cancel.isPending}>
            Back to refund
          </Button>
          <Button type="submit" form="no-refund-form" variant="danger" loading={cancel.isPending} disabled={touched && !valid}>
            Cancel booking
          </Button>
        </>
      }
    >
      <form id="no-refund-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-[13px] leading-relaxed text-stone-600">
          {paid !== null && paid > 0 ? `The guest keeps none of the ${formatInr(paid)} still paid in. ` : ""}
          The {pluralize(target.travellers, "seat")} go back on sale now.
        </p>
        <Field
          label="Why no money goes back"
          hint="Kept on the payment record, e.g. non-refundable under the policy, or refunded by bank transfer."
          error={touched && !valid ? "Give a reason of at least 5 characters." : null}
        >
          {(control) => (
            <Textarea
              {...control}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              data-autofocus
            />
          )}
        </Field>
      </form>
    </Modal>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One toast that says exactly what happened to the money, whether or not the dialog is still open. */
function announceRefund(result: RefundResult, target: RefundTarget, cancelling: boolean) {
  const amount = formatInr(result.refund.amount);
  const cancelled = result.booking.status === "CANCELLED" || result.booking.status === "REFUND_PENDING" || result.booking.status === "REFUNDED";
  if (result.refund.status === "FAILED") {
    toast.error(`Couldn't send the refund to ${target.guestName}`, {
      duration: 10000,
      description:
        cancelled && cancelling
          ? `The gateway refused ${amount}, so no money moved. The booking stays cancelled and the money shows as owed. Send it again from the booking.`
          : cancelling
            ? `The gateway refused ${amount}, so no money moved. The booking isn't cancelled.`
            : `The gateway refused ${amount}, so no money moved. Check the payment in the gateway dashboard before trying again.`,
    });
    return;
  }
  const prefix = cancelling && cancelled ? `${target.bookingNumber} cancelled. ` : "";
  if (result.refund.speedProcessed === "offline") {
    toast.success(`${prefix}${amount} recorded as paid back to ${target.guestName}`);
    return;
  }
  const demo = Boolean(result.refund.gatewayRefundId?.startsWith("rfnd_demo_"));
  toast.success(`${prefix}Refund of ${amount} sent to ${target.guestName}`, {
    description: demo ? "Demo mode: recorded only, no money moved." : `Refund ${result.refund.refundNumber}. The bank reference usually arrives within a day.`,
  });
}
