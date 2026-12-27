"use client";

import { useState, type FormEvent } from "react";
import type { BookingStatus } from "@prisma/client";
import { holdsSeats } from "@/lib/booking-status";
import { getStatusMeta } from "@/lib/admin/status";
import { formatInr, pluralize } from "@/lib/admin/ui/format";
import { OFFLINE_METHODS, OFFLINE_METHOD_LABELS, REFERENCE_REQUIRED, referenceLabel, type OfflineMethod } from "@/lib/offline-payment-labels";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/admin/ui/Field";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { checkReceivedAmount } from "./refund-validation";
import { focusFirstErrorIn } from "@/lib/admin/ui/focus-first-error";

export type StatusChange = {
  bookingNumber: string;
  guestName: string;
  travellers: number;
  from: BookingStatus;
  to: BookingStatus;
  /** Confirming a booking with no captured payment: record the money first. */
  needsPayment?: boolean;
  /** What the booking costs, the most that can be recorded. */
  amountDue?: number;
};

/** What goes with the status in the PATCH body (money received, or why none was). */
export type StatusExtras = {
  received?: { amount: number; method: OfflineMethod; reference?: string; receivedOn: string };
  noPaymentReason?: string;
};

/** Short action label for a transition, used on buttons. */
export function transitionLabel(to: BookingStatus): string {
  if (to === "CONFIRMED") return "Mark confirmed";
  if (to === "COMPLETED") return "Mark trip completed";
  if (to === "CANCELLED") return "Cancel booking";
  return `Move to ${getStatusMeta(to).label.toLowerCase()}`;
}

function consequence(change: StatusChange): string {
  const seats = pluralize(change.travellers, "seat");
  switch (change.to) {
    case "CONFIRMED":
      return `The guest's ${seats} stay locked for them.`;
    case "COMPLETED":
      return "Marks the trip as travelled. Do this after the guest returns.";
    case "CANCELLED":
      // Paid bookings are cancelled through "Cancel and refund", so this is an unpaid booking.
      return holdsSeats(change.from) ? `Nothing was paid on this booking. The ${seats} go back on sale now.` : "Nothing was paid on this booking.";
    default:
      return "";
  }
}

export function StatusChangeModal({
  change,
  pending,
  onConfirm,
  onClose,
}: {
  change: StatusChange | null;
  pending: boolean;
  onConfirm: (change: StatusChange, extras?: StatusExtras) => void;
  onClose: () => void;
}) {
  if (!change) return null;
  if (change.to === "CONFIRMED" && change.needsPayment) {
    return <ConfirmWithPayment key={change.bookingNumber} change={change} pending={pending} onConfirm={onConfirm} onClose={onClose} />;
  }
  const destructive = change.to === "CANCELLED";
  return (
    <Modal
      open
      onClose={onClose}
      busy={pending}
      size="sm"
      tone={destructive ? "danger" : "default"}
      title={`${transitionLabel(change.to)}?`}
      description={`${change.guestName} · ${change.bookingNumber}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            {destructive ? "Keep booking" : "Not now"}
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            loading={pending}
            onClick={() => {
              if (!pending) onConfirm(change);
            }}
            data-autofocus
          >
            {transitionLabel(change.to)}
          </Button>
        </>
      }
    >
      <p className="text-[13px] leading-relaxed text-stone-600">{consequence(change)}</p>
    </Modal>
  );
}

type Paid = "received" | "nothing";
const FORM_ID = "confirm-payment-form";
const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Confirming by hand means the money came in outside the gateway. Recording it
 * here keeps the booking's money adding up, and lets it be refunded later.
 */
function ConfirmWithPayment({
  change,
  pending,
  onConfirm,
  onClose,
}: {
  change: StatusChange;
  pending: boolean;
  onConfirm: (change: StatusChange, extras: StatusExtras) => void;
  onClose: () => void;
}) {
  const due = change.amountDue ?? 0;
  const [paid, setPaid] = useState<Paid>("received");
  const [amountText, setAmountText] = useState(due > 0 ? String(due) : "");
  const [method, setMethod] = useState<OfflineMethod>("bank_transfer");
  const [reference, setReference] = useState("");
  const [receivedOn, setReceivedOn] = useState(todayIST);
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);

  const amount = checkReceivedAmount(amountText, due);
  const refNeeded = REFERENCE_REQUIRED.has(method);
  const refMissing = refNeeded && !reference.trim();
  const reasonOk = reason.trim().length >= 5;
  const valid = paid === "received" ? amount.ok && !refMissing && Boolean(receivedOn) : reasonOk;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setTouched(true);
    if (!valid) {
      focusFirstErrorIn(event);
      return;
    }
    if (paid === "nothing") {
      onConfirm(change, { noPaymentReason: reason.trim() });
      return;
    }
    if (!amount.ok) return;
    onConfirm(change, {
      received: { amount: amount.value, method, reference: reference.trim() || undefined, receivedOn },
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      busy={pending}
      size="md"
      title="Mark confirmed"
      description={`${change.guestName} · ${change.bookingNumber}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Not now
          </Button>
          <Button type="submit" form={FORM_ID} variant="primary" loading={pending} disabled={touched && !valid}>
            {paid === "received" && amount.ok ? `Record ${formatInr(amount.value)} and confirm` : "Confirm booking"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-4">
        <p className="text-[13px] leading-relaxed text-stone-600">
          Nothing came through the payment gateway on this booking. Record what the guest paid, so it can be refunded if they
          cancel. {consequence(change)}
        </p>

        <SegmentedControl
          label="Was anything paid?"
          value={paid}
          onChange={(v) => {
            setPaid(v);
            setTouched(false);
          }}
          options={[
            { value: "received", label: "Guest paid" },
            { value: "nothing", label: "Nothing paid" },
          ]}
        />

        {paid === "received" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Amount received (₹)"
                hint={due > 0 ? `The booking costs ${formatInr(due)}.` : undefined}
                error={touched && !amount.ok ? amount.error : null}
              >
                {(control) => (
                  <Input
                    {...control}
                    inputMode="decimal"
                    autoComplete="off"
                    className="oxd-num"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    onBlur={() => setTouched(true)}
                    data-autofocus
                  />
                )}
              </Field>
              <Field label="Received on">
                {(control) => (
                  <Input {...control} type="date" max={todayIST()} value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} />
                )}
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="How they paid">
                {(control) => (
                  <Select {...control} value={method} onChange={(e) => setMethod(e.target.value as OfflineMethod)}>
                    {OFFLINE_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {OFFLINE_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field
                label={capitalise(referenceLabel(method))}
                optional={!refNeeded}
                error={touched && refMissing ? `Add the ${referenceLabel(method)} so the payment can be traced.` : null}
              >
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="off"
                    maxLength={80}
                    className="oxd-num"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                  />
                )}
              </Field>
            </div>
          </>
        ) : (
          <Field
            label="Why nothing was paid"
            hint="Added to the booking's staff notes, e.g. a complimentary seat for a partner."
            error={touched && !reasonOk ? "Give a reason of at least 5 characters." : null}
          >
            {(control) => (
              <Textarea {...control} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} data-autofocus />
            )}
          </Field>
        )}
      </form>
    </Modal>
  );
}
