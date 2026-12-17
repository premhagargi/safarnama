/**
 * Expedition Travel Refund Policy & Calculation Engine
 * 
 * The tiers themselves live in cancellation-policy.ts.
 * Supports automatic tiered calculations, special reason waivers, and admin overrides.
 */

import { daysUntil, refundTerms } from "./cancellation-policy";

export type RefundPolicyTier = "POLICY" | "TIER_NON_REFUNDABLE" | "SPECIAL_WAIVER" | "ADMIN_CUSTOM";

export interface RefundQuoteInput {
  totalPaidAmount: number;
  remainingRefundable: number;
  departureDate?: Date | string | null;
  reason?: string;
  isCustomOverride?: boolean;
  customAmount?: number;
  customDeduction?: number;
  totalSeats?: number;
  seatsToCancel?: number;
  /** When the booking was made, for the cooling-off window. */
  bookedAt?: Date | string | null;
}

export interface RefundQuoteResult {
  tier: RefundPolicyTier;
  tierLabel: string;
  daysToDeparture: number | null;
  grossAmount: number;
  suggestedDeduction: number;
  finalRefundAmount: number;
  refundPercentage: number;
  seatsToRestore: number;
  policyNotes: string;
  isEligible: boolean;
}

export function calculateRefundQuote(input: RefundQuoteInput): RefundQuoteResult {
  const {
    totalPaidAmount,
    remainingRefundable,
    departureDate,
    reason,
    isCustomOverride,
    customAmount,
    customDeduction = 0,
    totalSeats = 1,
    seatsToCancel = 1,
  } = input;

  // 1. Check if any refundable balance remains
  if (remainingRefundable <= 0) {
    return {
      tier: "TIER_NON_REFUNDABLE",
      tierLabel: "Already refunded in full",
      daysToDeparture: null,
      grossAmount: 0,
      suggestedDeduction: 0,
      finalRefundAmount: 0,
      refundPercentage: 0,
      seatsToRestore: 0,
      policyNotes: "No refundable balance remaining on this transaction.",
      isEligible: false,
    };
  }

  // Calculate proportional share if canceling partial seats
  const safeTotalSeats = Math.max(1, totalSeats);
  const safeSeatsToCancel = Math.min(safeTotalSeats, Math.max(1, seatsToCancel));
  const seatFraction = safeSeatsToCancel / safeTotalSeats;
  const proportionalPaid = Math.min(remainingRefundable, Math.round(totalPaidAmount * seatFraction));

  // 2. Admin custom override
  if (isCustomOverride && typeof customAmount === "number") {
    const safeAmount = Math.max(0, Math.min(remainingRefundable, customAmount));
    const safeDeduction = Math.max(0, customDeduction);
    const net = Math.max(0, safeAmount - safeDeduction);
    return {
      tier: "ADMIN_CUSTOM",
      tierLabel: "Amount set by the team",
      daysToDeparture: null,
      grossAmount: safeAmount,
      suggestedDeduction: safeDeduction,
      finalRefundAmount: net,
      refundPercentage: Math.round((net / proportionalPaid) * 100),
      seatsToRestore: safeSeatsToCancel,
      policyNotes: "Custom administrative decision applied directly by concierge operations.",
      isEligible: net > 0,
    };
  }

  // 3. Special operator waivers (100% refund, 0 deduction)
  if (
    reason === "EXPEDITION_RESCHEDULED" ||
    reason === "FORCE_MAJEURE" ||
    reason === "DUPLICATE_PAYMENT"
  ) {
    return {
      tier: "SPECIAL_WAIVER",
      tierLabel: "Full refund, no fee kept",
      daysToDeparture: null,
      grossAmount: proportionalPaid,
      suggestedDeduction: 0,
      finalRefundAmount: proportionalPaid,
      refundPercentage: 100,
      seatsToRestore: safeSeatsToCancel,
      policyNotes: "100% full refund issued due to force majeure, operator reschedule, or duplicate billing.",
      isEligible: true,
    };
  }

  // 4. The published policy, by days left and time since booking
  const terms = refundTerms(proportionalPaid, departureDate ? new Date(departureDate).toISOString() : null, input.bookedAt);
  return {
    tier: terms.refund > 0 ? "POLICY" : "TIER_NON_REFUNDABLE",
    tierLabel: `${terms.label}: ${terms.percent}% back`,
    daysToDeparture: departureDate ? daysUntil(new Date(departureDate).toISOString()) : null,
    grossAmount: proportionalPaid,
    suggestedDeduction: terms.deduction,
    finalRefundAmount: terms.refund,
    refundPercentage: terms.percent,
    seatsToRestore: safeSeatsToCancel,
    policyNotes: terms.deduction > 0 ? `₹${terms.deduction.toLocaleString("en-IN")} is kept under the cancellation policy.` : "Refunded in full under the cancellation policy.",
    isEligible: terms.refund > 0,
  };
}
