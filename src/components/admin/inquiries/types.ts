import type { CameFrom } from "@/lib/attribution";

export type InquiryStatus = "NEW" | "CONTACTED" | "APPROVED" | "DECLINED" | "ARCHIVED";

export const INQUIRY_STATUSES: InquiryStatus[] = ["NEW", "CONTACTED", "APPROVED", "DECLINED", "ARCHIVED"];
export const INQUIRY_KINDS = ["LEAD", "TRIP", "PARTNER", "SCOUT"] as const;

/** Row from GET /api/admin/inquiries (`items`). */
export type InquiryItem = {
  id: string;
  kind: string;
  status: InquiryStatus;
  name: string;
  email: string | null;
  phone: string | null;
  subject: string | null;
  payload: Record<string, unknown> | null;
  referralCode: string | null;
  adminNotes: string | null;
  createdAt: string;
  /** The visit that led here, when we know it. */
  cameFrom: CameFrom | null;
};

export type InquiryListResponse = {
  total: number;
  page: number;
  limit: number;
  pages: number;
  /** Count of NEW inquiries per kind, for the queue tabs. */
  newByKind: Record<string, number>;
  items: InquiryItem[];
};

/** What the guest asked about, from the free-form payload. */
export function inquiryInterest(item: InquiryItem): string {
  const p = item.payload ?? {};
  const value = p.destinationWishlist ?? p.circuit ?? p.destination ?? item.subject;
  return value ? String(value) : "General inquiry";
}
