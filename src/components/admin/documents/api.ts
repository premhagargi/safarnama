import { ApiError, api } from "@/lib/client-api";

export type DocStatus = "SUBMITTED" | "CHECKED" | "REJECTED";
export type BookingDocument = {
  id: string;
  travellerIndex: number;
  docType: string;
  last4: string;
  expiresOn: string | null;
  status: DocStatus;
  note: string | null;
  deleteAfter: string;
  purgedAt: string | null;
  /** The name typed at checkout for this traveller. */
  bookedName: string | null;
  /** How the passport name compares with it, worked out on the server. */
  nameMatch: "SAME" | "ORDER" | "PARTIAL" | "DIFFERENT" | null;
};
export type VisaRoute = "NONE" | "TEAM" | "GUEST";
export type VisaStatus = "NOT_STARTED" | "SUBMITTED" | "APPLIED" | "APPROVED" | "REJECTED";
export type BookingVisa = {
  travellerIndex: number;
  status: VisaStatus;
  note: string | null;
  validUntil: string | null;
  purgedAt: string | null;
  hasPhoto: boolean;
  hasVisa: boolean;
};
export type BookingDocuments = {
  visa: { route: VisaRoute; country: string; summary: string; doneBy: string | null; official: { label: string; url: string }[] } | null;
  /** Null when the visa tables aren't in the database yet. */
  /** The guest's upload page: taking uploads, closed because everything's in, or closed by time. */
  window: { state: "open" | "done" | "expired"; closesAt: string } | null;
  visas: BookingVisa[] | null;
  travellers: number;
  /** The trip's last day, YYYY-MM-DD. */
  tripEnd: string | null;
  passport: boolean;
  needed: boolean;
  open: boolean;
  keyReady: boolean;
  emailReady: boolean;
  url: string | null;
  lastSentAt: string | null;
  lastOpened: { by: string | null; at: string } | null;
  history: Array<{ action: HistoryAction; by: string | null; traveller: number | null; at: string }>;
  documents: BookingDocument[];
};
export type HistoryAction =
  | "REVEAL"
  | "FILE"
  | "CHECK"
  | "REJECT"
  | "REQUEST"
  | "PURGE"
  | "VISA_PHOTO"
  | "VISA_FILE"
  | "VISA_APPLIED"
  | "VISA_APPROVED"
  | "VISA_REJECTED"
  | "VISA_UPLOAD"
  | "VISA_PURGE";
export type Revealed = { fullName: string; number: string; nationality: string; dob: string; expiry: string };
export type DocRow = {
  bookingNumber: string;
  guest: string;
  trip: string;
  start: string;
  travellers: number;
  received: number;
  toCheck: number;
  lastSentAt: string | null;
  visaRoute: VisaRoute;
  /** False until the visa tables are in the database. */
  visaTracked: boolean;
  /** Travellers whose visa photo or visa the guest still has to send. */
  visaFromGuest: number;
  /** Travellers whose visa is with the team: apply, upload or check. */
  visaForTeam: number;
};
export type DocList = {
  rows: DocRow[];
  counts: { all: number; missing: number; check: number };
  keyReady: boolean;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

const visa = (n: string, i: number) => `/api/admin/visas/${encodeURIComponent(n)}/${i}`;
const booking = (n: string) => `/api/admin/bookings/${encodeURIComponent(n)}/documents`;
const doc = (id: string) => `/api/admin/documents/${encodeURIComponent(id)}`;

export const documentApi = {
  list: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") sp.set(k, String(v));
    return api<DocList>(`/api/admin/documents?${sp}`);
  },
  booking: (n: string) => api<BookingDocuments>(booking(n)),
  request: (n: string, key: string) => api(booking(n), { body: {}, idempotencyKey: key, timeoutMs: 25_000 }),
  decide: (id: string, body: { action: "check" } | { action: "reject"; note: string }) => api(doc(id), { method: "PATCH", body }),
  reveal: (id: string) => api<Revealed>(`${doc(id)}/reveal`, { method: "POST" }),
  fileUrl: (id: string) => `${doc(id)}/file/`,
  visaFileUrl: (n: string, i: number, kind: "PHOTO" | "VISA") => `${visa(n, i)}/?kind=${kind}`,
  visaDecide: (n: string, i: number, body: { action: "applied" } | { action: "approve"; validUntil?: string } | { action: "reject"; note: string }) =>
    api(visa(n, i), { method: "PATCH", body }),
  visaUpload: async (n: string, i: number, file: File, validUntil: string) => {
    const form = new FormData();
    form.set("file", file);
    if (validUntil) form.set("validUntil", validUntil);
    let res: Response;
    try {
      res = await fetch(`${visa(n, i)}/`, { method: "POST", body: form, credentials: "same-origin", signal: AbortSignal.timeout(90_000) });
    } catch (e) {
      const timedOut = e instanceof DOMException && e.name === "TimeoutError";
      throw new ApiError(
        timedOut ? "The upload took too long. Check your connection and try again." : "We couldn't reach the server. Check your connection and try again.",
        timedOut ? 408 : 0,
        timedOut ? "TIMEOUT" : "NETWORK"
      );
    }
    const body = (await res.json().catch(() => null)) as { error?: string; code?: string } | null;
    if (!res.ok) {
      const fallback = res.status === 413 ? "That file is too big to upload. Use a smaller scan or photo." : "The upload didn't go through. Try again.";
      throw new ApiError(body?.error ?? fallback, res.status, body?.code);
    }
  },
};
