/**
 * The company's own details for invoices, read from environment variables so
 * nothing legal is ever guessed in code. A tax invoice is issued only when the
 * GSTIN, legal name and address are all set; otherwise the document is a
 * payment receipt with no tax lines.
 *
 *   COMPANY_LEGAL_NAME   Registered name, e.g. "One X Destiny Travels Private Limited"
 *   COMPANY_ADDRESS      Registered address; separate lines with "|". Unset uses the office (lib/site.ts)
 *   COMPANY_GSTIN        15-character GSTIN (its first two digits give the state)
 *   COMPANY_PAN          Optional
 *   COMPANY_EMAIL        Optional, printed in the footer
 *   COMPANY_PHONE        Optional, printed in the footer
 *   INVOICE_PREFIX       Optional, 2 to 5 capital letters, default "OXD"
 *   INVOICE_GST_RATE     Optional percent, default 5 (tour operator services)
 *   INVOICE_SAC          Optional, default 998552 (tour operator services)
 */
import { SITE } from "@/lib/site";
import { isGstin, stateOfGstin } from "./gst";
import type { InvoiceParty } from "./types";

export interface SellerConfig {
  party: InvoiceParty;
  /** All three of legal name, address and GSTIN are set. */
  canIssueTaxInvoice: boolean;
  prefix: string;
  gstRate: number;
  sac: string;
}

const clean = (v: string | undefined) => (v ?? "").trim();

export function sellerConfig(env: NodeJS.ProcessEnv = process.env): SellerConfig {
  // COMPANY_* first; the NEXT_PUBLIC_COMPANY_* names in .env.example (which the site's footer reads) count too,
  // so filling either set gives a proper tax invoice.
  const legalName = clean(env.COMPANY_LEGAL_NAME) || clean(env.NEXT_PUBLIC_COMPANY_LEGAL_NAME);
  const address = (clean(env.COMPANY_ADDRESS) || clean(env.NEXT_PUBLIC_COMPANY_ADDRESS) || SITE.office.lines.join("|"))
    .split("|")
    .map((l) => l.trim())
    .filter(Boolean);
  const gstinRaw = (clean(env.COMPANY_GSTIN) || clean(env.NEXT_PUBLIC_COMPANY_GSTIN)).toUpperCase();
  const gstin = isGstin(gstinRaw) ? gstinRaw : null;
  const pan = clean(env.COMPANY_PAN).toUpperCase();

  const prefixRaw = clean(env.INVOICE_PREFIX).toUpperCase();
  const prefix = /^[A-Z]{2,5}$/.test(prefixRaw) ? prefixRaw : "OXD";

  const rateRaw = Number(clean(env.INVOICE_GST_RATE) || "5");
  const gstRate = Number.isFinite(rateRaw) && rateRaw >= 0 && rateRaw <= 28 ? rateRaw : 5;
  const sacRaw = clean(env.INVOICE_SAC);
  const sac = /^[0-9]{4,8}$/.test(sacRaw) ? sacRaw : "998552";

  return {
    party: {
      name: legalName || SITE.name,
      tradeName: legalName ? SITE.name : null,
      addressLines: address,
      gstin,
      pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan) ? pan : null,
      state: gstin ? stateOfGstin(gstin) : null,
      email: clean(env.COMPANY_EMAIL) || null,
      phone: clean(env.COMPANY_PHONE) || clean(env.NEXT_PUBLIC_SUPPORT_PHONE) || SITE.contact.phone.display,
      website: SITE.url.replace(/^https?:\/\//, "").replace(/\/$/, ""),
    },
    canIssueTaxInvoice: !!(gstin && legalName && address.length),
    prefix,
    gstRate,
    sac,
  };
}
