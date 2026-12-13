/** Shapes shared by the invoice API and the invoice page. No server imports. */

export type InvoiceKind = "TAX_INVOICE" | "RECEIPT";

export interface InvoiceParty {
  name: string;
  /** Registered or trade name shown under the legal name, if different. */
  tradeName?: string | null;
  addressLines: string[];
  gstin?: string | null;
  pan?: string | null;
  state?: { code: string; name: string } | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
}

export interface InvoiceLine {
  description: string;
  detail: string;
  sac: string | null;
  quantity: number;
  unit: string;
  /** Per-unit price before tax (tax invoice) or including tax (receipt). */
  rate: number;
  /** Line total before tax (tax invoice) or including tax (receipt). */
  amount: number;
}

export interface InvoiceTax {
  /** CGST + SGST inside one state, IGST across states. */
  mode: "intra" | "inter";
  rate: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
}

/** Frozen when the document is issued. */
export interface InvoiceSnapshot {
  version: 1;
  kind: InvoiceKind;
  number: string;
  issuedAt: string;
  bookingNumber: string;
  bookedAt: string;
  seller: InvoiceParty;
  buyer: InvoiceParty;
  placeOfSupply: { code: string; name: string } | null;
  trip: {
    name: string;
    start: string | null;
    end: string | null;
    origin: string | null;
    travellers: number;
    room: string | null;
    guests: string[];
  };
  lines: InvoiceLine[];
  tax: InvoiceTax | null;
  total: number;
  totalInWords: string;
}

/** Read fresh on every view, since money keeps moving after the invoice. */
export interface InvoiceAccount {
  status: string;
  payments: Array<{ date: string; method: string; reference: string | null; amount: number }>;
  refunds: Array<{ date: string; status: string; reference: string | null; amount: number }>;
  received: number;
  refunded: number;
  balanceDue: number;
}

export interface InvoiceView {
  invoice: InvoiceSnapshot;
  account: InvoiceAccount;
  /** True when the invoice could not be numbered and stored yet. */
  provisional: boolean;
}
