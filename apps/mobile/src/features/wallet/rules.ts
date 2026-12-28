export interface Voucher {
  code: string;
  title: string;
  discountType: string;
  discountValue: number;
  minOrderValue: number | null;
  expiresAt: string | null;
  isRedeemed: boolean;
}
export interface WalletData {
  creditBalance: number;
  tier: string;
  memberNumber: string;
  coupons: Voucher[];
  ledger: { id: string; date: string; title: string; amount: number; type: string }[];
}

/** Only what can still be used, the one that runs out first on top. */
export const live = (all: Voucher[], now = new Date().toISOString()) =>
  all.filter((c) => !c.isRedeemed && (!c.expiresAt || c.expiresAt > now)).sort((a, b) => (a.expiresAt ?? "9").localeCompare(b.expiresAt ?? "9"));
