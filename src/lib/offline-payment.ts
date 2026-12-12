/**
 * Money that moves outside the payment gateway: a guest paying by bank
 * transfer, UPI to the company account, cash or cheque, and the team paying
 * a guest back the same way.
 *
 * The CRM records these so every rupee on a booking has a row: a Payment with
 * no gateway id when money comes in, and a PROCESSED Refund with no gateway id
 * when it goes back. The reference (UTR, UPI transaction id, cheque number)
 * is kept so anyone can trace it later.
 */
import { parseRupeeAmount } from "./refund-ledger";
import { OFFLINE_METHODS, REFERENCE_REQUIRED, referenceLabel, type OfflineMethod } from "./offline-payment-labels";

export { OFFLINE_METHODS, OFFLINE_METHOD_LABELS, REFERENCE_REQUIRED, referenceLabel, type OfflineMethod } from "./offline-payment-labels";

/** Stored on Payment.paymentMethod so offline money reads clearly in every view. */
export const offlineMethodTag = (m: OfflineMethod) => `offline_${m}`;

export function offlineMethodFromTag(tag: string | null | undefined): OfflineMethod | null {
  if (!tag?.startsWith("offline_")) return null;
  const m = tag.slice("offline_".length);
  return (OFFLINE_METHODS as readonly string[]).includes(m) ? (m as OfflineMethod) : null;
}

/** A captured payment with no gateway id can only be refunded by the team paying it back. */
export const isOfflinePayment = (p: { gatewayPaymentId: string | null }) => !p.gatewayPaymentId;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type ReceivedMoney = {
  amount: number;
  method: OfflineMethod;
  reference: string | null;
  receivedOn: string;
};

/**
 * Read `{ amount, method, reference?, receivedOn? }` for money the guest paid
 * outside the gateway. `maxRupees` is what the booking costs. Returns an error
 * message for the admin on bad input.
 */
export function parseReceivedMoney(value: unknown, maxRupees: number, today: string): ReceivedMoney | string {
  if (!value || typeof value !== "object") return "Say how much the guest paid and how";
  const v = value as Record<string, unknown>;
  const amount = parseRupeeAmount(v.amount);
  if (amount === null) return "Enter the amount received, with at most two decimals";
  if (Math.round(amount * 100) > Math.round(maxRupees * 100)) {
    return `That's more than the ₹${maxRupees.toLocaleString("en-IN")} this booking costs`;
  }
  const method = typeof v.method === "string" && (OFFLINE_METHODS as readonly string[]).includes(v.method) ? (v.method as OfflineMethod) : null;
  if (!method) return "Choose how the guest paid";
  const reference = readReference(v.reference);
  if (reference === "invalid") return "Keep the reference under 80 characters";
  if (!reference && REFERENCE_REQUIRED.has(method)) return `Add the ${referenceLabel(method)} so the payment can be traced`;
  let receivedOn = today;
  if (v.receivedOn !== undefined && v.receivedOn !== null && v.receivedOn !== "") {
    if (typeof v.receivedOn !== "string" || !ISO_DATE.test(v.receivedOn) || Number.isNaN(Date.parse(v.receivedOn))) {
      return "Received date must be a date like 2026-12-12";
    }
    if (v.receivedOn > today) return "The money can't be received in the future";
    receivedOn = v.receivedOn;
  }
  return { amount, method, reference, receivedOn };
}

export type PaidBack = { method: OfflineMethod; reference: string | null };

/** Read `{ method, reference? }` for a refund the team paid back outside the gateway. */
export function parsePaidBack(value: unknown): PaidBack | string {
  if (!value || typeof value !== "object") return "Say how you paid the guest back";
  const v = value as Record<string, unknown>;
  const method = typeof v.method === "string" && (OFFLINE_METHODS as readonly string[]).includes(v.method) ? (v.method as OfflineMethod) : null;
  if (!method) return "Choose how you paid the guest back";
  const reference = readReference(v.reference);
  if (reference === "invalid") return "Keep the reference under 80 characters";
  if (!reference && REFERENCE_REQUIRED.has(method)) return `Add the ${referenceLabel(method)} so the refund can be traced`;
  return { method, reference };
}

function readReference(v: unknown): string | null | "invalid" {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") return "invalid";
  const t = v.trim();
  if (!t) return null;
  return t.length > 80 ? "invalid" : t;
}
