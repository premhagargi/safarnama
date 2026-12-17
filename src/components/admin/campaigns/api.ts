import { api } from "@/lib/client-api";
import type { CampaignReport } from "@/lib/admin/campaign-report";

export type CampaignLinkRow = {
  id: string;
  code: string;
  name: string;
  path: string;
  source: string;
  medium: string;
  campaign: string;
  content: string | null;
  archived: boolean;
  createdAt: string;
  clicks: number;
  visits: number;
};
export type LinkList = { links: CampaignLinkRow[]; total: number; page: number; limit: number; totalPages: number };
export type NewLink = { name: string; path: string; source: string; medium: string; campaign: string; content?: string };

export const queryString = (params: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") sp.set(k, String(v));
  return sp.toString();
};

export const campaignApi = {
  links: (params: Record<string, string | number | undefined>) => api<LinkList>(`/api/admin/links?${queryString(params)}`),
  create: (body: NewLink, key: string) => api<{ id: string; code: string }>("/api/admin/links", { body, idempotencyKey: key }),
  setArchived: (id: string, archived: boolean) => api<{ id: string }>(`/api/admin/links/${encodeURIComponent(id)}`, { method: "PATCH", body: { archived } }),
  report: (params: Record<string, string | number | undefined>) => api<CampaignReport>(`/api/admin/campaigns?${queryString(params)}`),
};
