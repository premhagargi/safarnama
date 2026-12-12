import { formatInr } from "@/lib/admin/ui/format";

export type AmountCheck = { ok: true; value: number } | { ok: false; error: string };

const MONEY = /^\d+(\.\d{1,2})?$/;

/** Refund amount rules: a positive rupee amount, at most 2 decimals, not above what is left to refund. */
export function checkRefundAmount(input: string, remaining: number): AmountCheck {
  const raw = input.trim().replace(/,/g, "");
  if (!raw) return { ok: false, error: "Enter the amount to refund." };
  if (!MONEY.test(raw)) return { ok: false, error: "Use a rupee amount with at most 2 decimals, e.g. 12500 or 12500.50." };
  const value = Number(raw);
  if (value <= 0) return { ok: false, error: "The amount must be more than ₹0." };
  if (value > remaining) return { ok: false, error: `That's more than the ${formatInr(remaining)} still refundable.` };
  return { ok: true, value };
}

/** Money the guest paid outside the gateway: a positive rupee amount, at most 2 decimals, not above the booking's price. */
export function checkReceivedAmount(input: string, price: number): AmountCheck {
  const raw = input.trim().replace(/,/g, "");
  if (!raw) return { ok: false, error: "Enter the amount the guest paid." };
  if (!MONEY.test(raw)) return { ok: false, error: "Use a rupee amount with at most 2 decimals, e.g. 12500 or 12500.50." };
  const value = Number(raw);
  if (value <= 0) return { ok: false, error: "The amount must be more than ₹0." };
  if (price > 0 && value > price) return { ok: false, error: `That's more than the ${formatInr(price)} this booking costs.` };
  return { ok: true, value };
}
