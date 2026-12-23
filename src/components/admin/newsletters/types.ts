import type { NewsletterBlock } from "@/lib/newsletter/blocks";

export type NewsletterStatus = "DRAFT" | "SCHEDULED" | "SENDING" | "SENT" | "ARCHIVED";
export type SendMode = "sandbox" | "test" | "live";

export type SendStats = {
  recipients: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  unsubscribed: number;
  failed: number;
  pending: number;
};

export type NewsletterListItem = {
  id: string;
  name: string;
  subject: string;
  status: NewsletterStatus;
  audience: string;
  scheduledAt: string | null;
  sentAt: string | null;
  sendMode: SendMode | null;
  updatedAt: string;
  createdAt: string;
  archivedFrom: NewsletterStatus | null;
  stats: SendStats;
};

export type NewsletterListResponse = {
  newsletters: NewsletterListItem[];
  counts: Record<NewsletterStatus, number>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

export type ReadinessIssue = { blockId?: string; field: string; message: string };

export type NewsletterDetail = {
  id: string;
  name: string;
  subject: string;
  preheader: string;
  blocks: NewsletterBlock[];
  audience: string;
  status: NewsletterStatus;
  version: number;
  scheduledAt: string | null;
  sendStartedAt: string | null;
  sentAt: string | null;
  recipientCount: number;
  sendMode: SendMode | null;
  archivedFrom: NewsletterStatus | null;
  updatedAt: string;
  createdAt: string;
  issues: ReadinessIssue[];
};

export type AudienceInfo = {
  audiences: Array<{ key: string; label: string; hint: string; count: number }>;
  mode: SendMode;
  testInbox: string;
  webhookConfigured: boolean;
};

export type QueueProgress = { status: string; total: number; queued: number; sending: number; sent: number; failed: number; skipped: number };

export type ReportRecipient = {
  id: string;
  email: string;
  status: string;
  error: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  openedAt: string | null;
  clickedAt: string | null;
  bouncedAt: string | null;
  unsubscribedAt: string | null;
  openCount: number;
  clickCount: number;
};

export type ReportResponse = {
  newsletter: {
    id: string;
    name: string;
    subject: string;
    status: NewsletterStatus;
    sendMode: SendMode | null;
    sendStartedAt: string | null;
    sentAt: string | null;
    recipientCount: number;
    audience: string;
  };
  stats: SendStats;
  links: Array<{ url: string; people: number; clicks: number }>;
  hours: Array<{ hour: string; opens: number; clicks: number }>;
  tests: Array<{ id: string; email: string; status: string; error: string | null; createdAt: string }>;
  recipients: ReportRecipient[];
  filter: string;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type Subscriber = {
  id: string;
  email: string;
  name: string | null;
  status: "SUBSCRIBED" | "UNSUBSCRIBED" | "BOUNCED" | "COMPLAINED";
  source: string;
  consentAt: string | null;
  consentNote: string | null;
  unsubscribedAt: string | null;
  userId: string | null;
  createdAt: string;
};

export type SubscriberListResponse = {
  subscribers: Subscriber[];
  counts: Record<Subscriber["status"], number>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export const MODE_COPY: Record<SendMode, { label: string; line: string }> = {
  sandbox: {
    label: "Sandbox",
    line: "Nothing leaves the server. Sends are recorded so you can try the whole flow.",
  },
  test: {
    label: "Test mode",
    line: "Every email goes to the team's test inbox, not to readers.",
  },
  live: { label: "Live", line: "Emails go to real readers." },
};

export function pct(part: number, whole: number): string {
  if (!whole) return "–";
  const v = (part / whole) * 100;
  return `${v < 10 && v > 0 ? v.toFixed(1) : Math.round(v)}%`;
}
