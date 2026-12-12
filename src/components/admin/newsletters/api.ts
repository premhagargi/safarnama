/** Fetchers for the newsletter screens. Every write that can be retried carries an idempotency key. */
import { api } from "@/lib/client-api";
import type { NewsletterBlock } from "@/lib/newsletter/blocks";
import type { AssetView } from "@/lib/storage/assets";
import type {
  AudienceInfo,
  NewsletterDetail,
  NewsletterListResponse,
  QueueProgress,
  ReportResponse,
  SendMode,
  SubscriberListResponse,
} from "./types";

const base = (id: string) => `/api/admin/newsletters/${encodeURIComponent(id)}`;
const qs = (params: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") sp.set(k, String(v));
  return sp.toString();
};

export const newsletterApi = {
  list: (params: Record<string, string | number | undefined>) => api<NewsletterListResponse>(`/api/admin/newsletters?${qs(params)}`),
  get: (id: string) => api<{ newsletter: NewsletterDetail; mode: SendMode }>(base(id)),
  audience: () => api<AudienceInfo>("/api/admin/newsletters/audience"),
  create: (template: string, key: string) => api<{ id: string }>("/api/admin/newsletters", { body: { template }, idempotencyKey: key }),
  save: (
    id: string,
    body: { version: number; name?: string; subject?: string; preheader?: string; audience?: string; blocks?: NewsletterBlock[] },
    key: string,
    signal?: AbortSignal
  ) => api<{ newsletter: NewsletterDetail }>(base(id), { method: "PATCH", body, idempotencyKey: key, signal }),
  duplicate: (id: string, key: string) => api<{ id: string }>(`${base(id)}/duplicate`, { method: "POST", body: {}, idempotencyKey: key }),
  archive: (id: string, archived: boolean) => api<{ newsletter: NewsletterDetail }>(`${base(id)}/archive`, { body: { archived } }),
  remove: (id: string) => api<{ deleted: true }>(base(id), { method: "DELETE" }),
  schedule: (id: string, scheduledAt: string | null, key: string) =>
    api<{ newsletter: NewsletterDetail }>(`${base(id)}/schedule`, { body: { scheduledAt }, idempotencyKey: key }),
  send: (id: string, key: string) =>
    api<{ recipients: number; progress: QueueProgress }>(`${base(id)}/send`, { method: "POST", body: {}, idempotencyKey: key, timeoutMs: 35_000 }),
  progress: (id: string) => api<{ progress: QueueProgress }>(`${base(id)}/progress`, { method: "POST", body: {}, timeoutMs: 30_000 }),
  test: (id: string, to: string[], key: string) =>
    api<{ mode: SendMode; results: Array<{ email: string; ok: boolean; deliveredTo: string | null; error: string | null }>; warnings: unknown[] }>(
      `${base(id)}/test`,
      { body: { to }, idempotencyKey: key, timeoutMs: 25_000 }
    ),
  report: (id: string, params: Record<string, string | number | undefined>) => api<ReportResponse>(`${base(id)}/report?${qs(params)}`),
  dispatchDue: () => api<unknown>("/api/admin/newsletters/dispatch", { method: "POST", body: {} }),
};

export const subscriberApi = {
  list: (params: Record<string, string | number | undefined>) => api<SubscriberListResponse>(`/api/admin/subscribers?${qs(params)}`),
  add: (people: Array<{ email: string; name?: string }>, consentNote: string, key: string) =>
    api<{ added: number; alreadySubscribed: number; notReAdded: number; invalid: string[]; invalidCount: number }>("/api/admin/subscribers", {
      body: { people, consent: true, consentNote },
      idempotencyKey: key,
    }),
  setStatus: (id: string, status: "SUBSCRIBED" | "UNSUBSCRIBED", consentNote?: string) =>
    api<{ status: string }>(`/api/admin/subscribers/${encodeURIComponent(id)}`, { method: "PATCH", body: { status, consentNote } }),
  erase: (id: string) => api<{ deleted: true }>(`/api/admin/subscribers/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export const uploadApi = {
  library: (purpose: string, page: number) =>
    api<{ configured: boolean; items: AssetView[]; pagination: { page: number; totalPages: number; total: number } }>(
      `/api/admin/uploads?${qs({ purpose, page, limit: 24 })}`
    ),
  remove: (id: string) => api<{ id: string }>(`/api/admin/uploads/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
