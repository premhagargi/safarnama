import { api } from "@/lib/client-api";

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
};
export type BookingDocuments = {
  travellers: number;
  passport: boolean;
  needed: boolean;
  open: boolean;
  keyReady: boolean;
  emailReady: boolean;
  url: string | null;
  lastSentAt: string | null;
  lastOpened: { by: string | null; at: string } | null;
  history: Array<{ action: "REVEAL" | "FILE" | "CHECK" | "REJECT" | "REQUEST" | "PURGE"; by: string | null; traveller: number | null; at: string }>;
  documents: BookingDocument[];
};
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
};
