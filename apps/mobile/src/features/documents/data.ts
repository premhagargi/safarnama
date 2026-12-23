import { useQuery } from "@tanstack/react-query";
import type { DocStatus } from "@/lib/trip-stage";
import type { VisaStatus } from "@/lib/visas/rules";
import type { PassportView } from "@/lib/passports/rules";
import { api } from "~/lib/api";

/** What the site says about a booking's documents. The parts the older site doesn't send are optional. */
export interface Papers {
  travellers: number;
  fromGuest: number;
  passport: boolean;
  visa: boolean;
  window?: { state: "open" | "done" | "expired"; closesAt: string };
  people?: { doc: DocStatus; visa: VisaStatus | null; docNote?: string | null; visaNote?: string | null }[];
}

export interface SavedPassport {
  id: string;
  fullName: string;
  isLead: boolean;
  passport: PassportView | null;
  unreadable?: boolean;
}

/** Passport details stay in memory while the app is open, and are never written to the phone. */
export function useSavedPassports(on = true) {
  return useQuery({
    queryKey: ["mine", "passports"],
    queryFn: ({ signal }) => api<{ travellers: SavedPassport[] }>("/api/user/passports", { signal }).then((r) => r.travellers),
    enabled: on,
    staleTime: 60_000,
    retry: 1,
  });
}

export const DOC_WORDS: Record<DocStatus, string> = { NONE: "Not sent yet", SUBMITTED: "Sent. We’re checking it.", CHECKED: "Checked", REJECTED: "Needs sending again" };
