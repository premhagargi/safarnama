/**
 * Expedition Travel Refund Policy & Calculation Engine
 * 
 * Rules modeled after luxury private expedition clubs (Prior, Aman, Pelorus).
 * Supports automatic tiered calculations, special reason waivers, and admin overrides.
 */

export type RefundPolicyTier =
  | "TIER_FULL_30_DAYS"
  | "TIER_PARTIAL_75"
  | "TIER_PARTIAL_50"
  | "TIER_NON_REFUNDABLE"
  | "SPECIAL_WAIVER"
  | "ADMIN_CUSTOM";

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

  // 4. Days until departure calculation
  let daysToDeparture: number | null = null;
  if (departureDate) {
    const depTime = new Date(departureDate).getTime();
    const now = Date.now();
    const diffMs = depTime - now;
    daysToDeparture = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }

  // If no date available or departure > 30 days
  if (daysToDeparture === null || daysToDeparture >= 30) {
    // 100% minus standard administrative fee (₹2,500 or 2.5%, whichever is lower)
    const adminFee = Math.min(2500, Math.round(proportionalPaid * 0.025));
    const finalAmount = Math.max(0, proportionalPaid - adminFee);
    return {
      tier: "TIER_FULL_30_DAYS",
      tierLabel: "30 or more days before departure: full refund less a small fee",
      daysToDeparture,
      grossAmount: proportionalPaid,
      suggestedDeduction: adminFee,
      finalRefundAmount: finalAmount,
      refundPercentage: Math.round((finalAmount / proportionalPaid) * 100),
      seatsToRestore: safeSeatsToCancel,
      policyNotes: `Full refund minus nominal ₹${adminFee.toLocaleString("en-IN")} payment gateway handling fee.`,
      isEligible: true,
    };
  }

  // 20 to 29 days
  if (daysToDeparture >= 20) {
    const percentage = 75;
    const gross = proportionalPaid;
    const finalAmount = Math.round(gross * 0.75);
    const deduction = gross - finalAmount;
    return {
      tier: "TIER_PARTIAL_75",
      tierLabel: "20 to 29 days before departure: 75% back",
      daysToDeparture,
      grossAmount: gross,
      suggestedDeduction: deduction,
      finalRefundAmount: finalAmount,
      refundPercentage: 75,
      seatsToRestore: safeSeatsToCancel,
      policyNotes: "75% refund per standard club itinerary cancellation schedule.",
      isEligible: true,
    };
  }

  // 10 to 19 days
  if (daysToDeparture >= 10) {
    const percentage = 50;
    const gross = proportionalPaid;
    const finalAmount = Math.round(gross * 0.50);
    const deduction = gross - finalAmount;
    return {
      tier: "TIER_PARTIAL_50",
      tierLabel: "10 to 19 days before departure: 50% back",
      daysToDeparture,
      grossAmount: gross,
      suggestedDeduction: deduction,
      finalRefundAmount: finalAmount,
      refundPercentage: 50,
      seatsToRestore: safeSeatsToCancel,
      policyNotes: "50% refund per standard club itinerary cancellation schedule.",
      isEligible: true,
    };
  }

  // Less than 10 days
  return {
    tier: "TIER_NON_REFUNDABLE",
    tierLabel: "Under 10 days before departure: no refund",
    daysToDeparture,
    grossAmount: proportionalPaid,
    suggestedDeduction: proportionalPaid,
    finalRefundAmount: 0,
    refundPercentage: 0,
    seatsToRestore: safeSeatsToCancel,
    policyNotes: "Itinerary booked within 10 days of departure is non-refundable per standard club charter agreement. Concierge override permitted.",
    isEligible: false,
  };
}
