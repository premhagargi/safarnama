/** API shapes for itineraries, shared by the routes and the screens. */
import type { PlanDay, ReadinessIssue } from "./days";

export const ITINERARY_STATUSES = ["DRAFT", "SENT", "CHANGES_REQUESTED", "ACCEPTED", "DECLINED", "ARCHIVED"] as const;
export type ItineraryStatus = (typeof ITINERARY_STATUSES)[number];

/** Statuses the team can still edit. An accepted plan is a record of what the guest agreed to. */
export const EDITABLE_ITINERARY: readonly ItineraryStatus[] = ["DRAFT", "SENT", "CHANGES_REQUESTED"];
/** Statuses in which the guest's link answers. */
export const SHARED_ITINERARY: readonly ItineraryStatus[] = ["SENT", "CHANGES_REQUESTED", "ACCEPTED", "DECLINED"];

export type ItineraryListItem = {
  id: string;
  reference: string;
  title: string;
  status: ItineraryStatus;
  customerName: string;
  customerEmail: string;
  startDate: string | null;
  travellers: number;
  days: number;
  priceTotal: number | null; // rupees
  sentAt: string | null;
  lastViewedAt: string | null;
  respondedAt: string | null;
  updatedAt: string;
};

export type ItineraryDetail = ItineraryListItem & {
  version: number;
  customerPhone: string;
  userId: string | null;
  inquiryId: string | null;
  basedOnTrip: string | null;
  intro: string;
  plan: PlanDay[];
  included: string[];
  excluded: string[];
  priceNote: string;
  validUntil: string | null;
  firstViewedAt: string | null;
  viewCount: number;
  response: string | null;
  archivedFrom: ItineraryStatus | null;
  createdAt: string;
  sharePath: string | null;
  issues: ReadinessIssue[];
  /** Saved edits the guest's link doesn't show until it's sent again. */
  unsentChanges: boolean;
};

/** What the guest sees: no internal fields, no ids beyond the reference. */
export type PublicItinerary = {
  reference: string;
  title: string;
  status: ItineraryStatus;
  customerName: string;
  startDate: string | null;
  travellers: number;
  intro: string;
  plan: PlanDay[];
  included: string[];
  excluded: string[];
  priceTotal: number | null;
  priceNote: string;
  validUntil: string | null;
  expired: boolean;
  respondedAt: string | null;
  response: string | null;
};

export type ItineraryListResponse = {
  itineraries: ItineraryListItem[];
  counts: Record<ItineraryStatus, number>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};
