/**
 * Names and rules for money moved outside the gateway, safe to use in the
 * browser (no server imports). Server parsing lives in offline-payment.ts.
 */
export const OFFLINE_METHODS = ["bank_transfer", "upi", "cash", "cheque", "other"] as const;
export type OfflineMethod = (typeof OFFLINE_METHODS)[number];

export const OFFLINE_METHOD_LABELS: Record<OfflineMethod, string> = {
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cash: "Cash",
  cheque: "Cheque",
  other: "Other",
};

/** Methods where the bank gives a reference the team should keep. */
export const REFERENCE_REQUIRED: ReadonlySet<OfflineMethod> = new Set(["bank_transfer", "upi", "cheque"]);

export function referenceLabel(method: OfflineMethod): string {
  if (method === "bank_transfer") return "UTR number";
  if (method === "upi") return "UPI transaction ID";
  if (method === "cheque") return "cheque number";
  return "reference";
}

