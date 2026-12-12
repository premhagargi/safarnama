/** Fetchers for the itinerary screens. Writes that can be retried carry an idempotency key. */
import { api } from "@/lib/client-api";
import type { PlanDay } from "@/lib/itinerary/days";
import type { ItineraryDetail, ItineraryListResponse } from "@/lib/itinerary/types";

const base = (id: string) => `/api/admin/itineraries/${encodeURIComponent(id)}`;
const qs = (params: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") sp.set(k, String(v));
  return sp.toString();
};

export type ItineraryEdit = {
  version: number;
  title?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  startDate?: string | null;
  travellers?: number;
  intro?: string;
  plan?: PlanDay[];
  included?: string[];
  excluded?: string[];
  priceTotal?: string | number | null;
  priceNote?: string;
  validUntil?: string | null;
};

export type TripTemplate = { slug: string; name: string; type: string; days: number; destination: string };

export const itineraryApi = {
  list: (params: Record<string, string | number | undefined>) => api<ItineraryListResponse>(`/api/admin/itineraries?${qs(params)}`),
  trips: () => api<{ trips: TripTemplate[] }>("/api/admin/itineraries/trips"),
  get: (id: string) => api<{ itinerary: ItineraryDetail; emailConfigured: boolean }>(base(id)),
  create: (body: { fromTrip?: string; title?: string; customerName?: string; customerEmail?: string; inquiryId?: string }, key: string) =>
    api<{ id: string; reference: string }>("/api/admin/itineraries", { body, idempotencyKey: key }),
  save: (id: string, body: ItineraryEdit, key: string) => api<{ itinerary: ItineraryDetail }>(base(id), { method: "PATCH", body, idempotencyKey: key }),
  send: (id: string, notify: boolean, key: string) =>
    api<{ itinerary: ItineraryDetail; sharePath: string; emailed: boolean; emailConfigured: boolean }>(`${base(id)}/send`, {
      body: { notify },
      idempotencyKey: key,
      timeoutMs: 25_000,
    }),
  archive: (id: string, archived: boolean) => api<{ itinerary: ItineraryDetail }>(`${base(id)}/archive`, { body: { archived } }),
  duplicate: (id: string, key: string) => api<{ id: string }>(`${base(id)}/duplicate`, { body: {}, idempotencyKey: key }),
  newLink: (id: string, key: string) => api<{ itinerary: ItineraryDetail }>(`${base(id)}/link`, { body: {}, idempotencyKey: key }),
  remove: (id: string) => api<{ deleted: true }>(base(id), { method: "DELETE" }),
};
