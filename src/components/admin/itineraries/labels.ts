import type { ItineraryStatus } from "@/lib/itinerary/types";

/** How each state reads in the CRM. "Sent" reads as where the plan is: with the guest. */
export const ITINERARY_STATUS_LABEL: Record<ItineraryStatus, string> = {
  DRAFT: "Draft",
  SENT: "With guest",
  CHANGES_REQUESTED: "Changes asked",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  ARCHIVED: "Archived",
};
