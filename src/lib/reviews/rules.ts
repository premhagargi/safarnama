/** Fixed lists and limits for reviews. Safe to import in the browser. */
export const REVIEW_MAX = 2000;
export const REVIEW_NAME_MAX = 60;
export const REPLY_MAX = 1000;

/** Why a review may be turned down. A low rating is deliberately not one of them. */
export const REJECT_REASONS = [
  { value: "PERSONAL_DETAILS", label: "Shares someone's personal details" },
  { value: "OFFENSIVE", label: "Abusive or offensive language" },
  { value: "NOT_ABOUT_TRIP", label: "Not about the trip" },
  { value: "FAKE_OR_SPAM", label: "Spam, or not a real guest" },
  { value: "LEGAL", label: "Legal reasons" },
] as const;

export const RATING_WORDS = ["", "Poor", "Below par", "Okay", "Good", "Excellent"] as const;
