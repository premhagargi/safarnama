/**
 * The cancellation and refund policy, in one place. The policy page, checkout,
 * trip pages, the guest's cancel button and the team's refund screen all read
 * from here, so change a number here and it changes everywhere.
 * Safe to import in the browser.
 */
export const REFUND_TIERS = [
  { minDays: 30, percent: 100, fee: true },
  { minDays: 21, percent: 75, fee: false },
  { minDays: 14, percent: 50, fee: false },
  { minDays: 7, percent: 25, fee: false },
  { minDays: 0, percent: 0, fee: false },
] as const;

/** Taken from a 100% refund to cover what the payment gateway keeps. */
export const PROCESSING_FEE_RATE = 0.025;
export const PROCESSING_FEE_MAX = 2500;
/** Cancel this soon after booking, far enough ahead, and nothing at all is kept. */
export const COOLING_HOURS = 48;
export const COOLING_MIN_DAYS = 14;
export const REFUND_START_DAYS = 2;
export const REFUND_BANK_DAYS = "5 to 7 working days";

/** Calendar days in India from today to the day the trip leaves. */
export function daysUntil(departure: string, now = new Date()): number {
  const today = new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return Math.round((Date.parse(`${departure.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export interface RefundTerms {
  percent: number;
  /** Kept from the refund. */
  deduction: number;
  refund: number;
  label: string;
}

export function tierLabel(index: number): string {
  const t = REFUND_TIERS[index];
  const above = REFUND_TIERS[index - 1];
  if (!above) return `${t.minDays} days or more before departure`;
  if (t.minDays === 0) return `Less than ${above.minDays} days before departure`;
  return `${t.minDays} to ${above.minDays - 1} days before departure`;
}

/** What a guest who cancels now gets back from `paid` rupees. */
export function refundTerms(paid: number, departure: string | null, bookedAt?: Date | string | null, now = new Date()): RefundTerms {
  const days = departure ? daysUntil(departure, now) : null;
  const cooling = bookedAt && days !== null && days >= COOLING_MIN_DAYS && now.getTime() - new Date(bookedAt).getTime() <= COOLING_HOURS * 3_600_000;
  if (cooling) return { percent: 100, deduction: 0, refund: paid, label: `Cancelled within ${COOLING_HOURS} hours of booking` };

  // No known date: treat it as far off; the team can still change the amount.
  const i = days === null ? 0 : Math.max(0, REFUND_TIERS.findIndex((t) => days >= t.minDays));
  const tier = days !== null && days < 0 ? REFUND_TIERS[REFUND_TIERS.length - 1] : REFUND_TIERS[i];
  const gross = Math.round((paid * tier.percent) / 100);
  const fee = tier.fee ? Math.min(PROCESSING_FEE_MAX, Math.round(paid * PROCESSING_FEE_RATE)) : 0;
  const refund = Math.max(0, gross - fee);
  return { percent: tier.percent, deduction: paid - refund, refund, label: tierLabel(days !== null && days < 0 ? REFUND_TIERS.length - 1 : i) };
}

export const POLICY_SUMMARY = `Full refund, less a small processing fee, up to ${REFUND_TIERS[0].minDays} days before departure`;
