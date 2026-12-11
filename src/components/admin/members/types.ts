export interface ClubInvitation {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  normalizedPhone: string | null;
  status: "NEW" | "CONTACTED" | "APPROVED" | "DECLINED" | "ARCHIVED";
  city: string;
  wishlist: string;
  travelStyle: string | null;
  source: string;
  adminNotes: string | null;
  passSerial: string | null;
  createdAt: string;
}

export interface MemberLookupRecord {
  found: boolean;
  firstName?: string;
  tier?: string;
  memberNumber?: string;
  credits?: string;
  completedTrips?: number;
  statusLabel?: string;
  perks?: string[];
  message?: string;
  error?: string;
}
