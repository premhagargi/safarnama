/** Row from GET /api/admin/scouts. `referralCode` and `cohort` are "—" when unset. */
export type ScoutItem = {
  id: string;
  name: string;
  email: string;
  phone: string;
  referralCode: string;
  cohort: string;
  pointsBalance: number;
  bookingsCount: number;
  totalEarningsInr: number;
  createdAt: string;
};

export type ScoutListResponse = { total: number; page: number; limit: number; pages: number; scouts: ScoutItem[] };

export function referralLink(code: string): string {
  return `https://onexdestiny.com/r/${code}`;
}
