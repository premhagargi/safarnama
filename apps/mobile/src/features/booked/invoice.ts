/** The invoice as the site issued it: how its figures read, and a page of it to print or send. */
import type { InvoiceParty, InvoiceView } from "@/lib/invoice/types";

const money = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const exact = (n: number) => `₹${money.format(n)}`;
const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const onDay = (iso: string) => DAY.format(new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso));
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)}%`;

export const titleOf = ({ invoice }: InvoiceView) => (invoice.kind === "TAX_INVOICE" ? "Tax invoice" : "Payment receipt");

export type Sum = { label: string; value: string; strong?: boolean };

export function sums({ invoice, account }: InvoiceView): Sum[] {
  const t = invoice.tax;
  return [
    ...(t ? [{ label: "Taxable value", value: exact(t.taxable) }] : []),
    ...(t?.mode === "intra"
      ? [
          { label: `CGST at ${pct(t.rate / 2)}`, value: exact(t.cgst) },
          { label: `SGST at ${pct(t.rate / 2)}`, value: exact(t.sgst) },
        ]
      : t
        ? [{ label: `IGST at ${pct(t.rate)}`, value: exact(t.igst) }]
        : []),
    { label: t ? "Total" : "Total, taxes included", value: exact(invoice.total), strong: true },
    { label: "Received", value: exact(account.received) },
    ...(account.refunded > 0 ? [{ label: "Refunded", value: exact(account.refunded) }] : []),
    ...(account.balanceDue > 0 ? [{ label: "Still to pay", value: exact(account.balanceDue), strong: true }] : []),
  ];
}

export const partyLines = (p: InvoiceParty): string[] =>
  [p.tradeName, ...p.addressLines, p.gstin && `GSTIN ${p.gstin}`, p.pan && `PAN ${p.pan}`, p.state && `State ${p.state.name} (${p.state.code})`, p.email, p.phone].filter((l): l is string => Boolean(l));

const safe = (raw: string) => raw.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One A4 page, in plain HTML, for the phone's own print and share. */
export function invoiceHtml(view: InvoiceView): string {
  const { invoice: v, provisional } = view;
  const party = (heading: string, p: InvoiceParty) => `<div><h2>${heading}</h2><b>${safe(p.name)}</b>${partyLines(p).map((l) => `<p>${safe(l)}</p>`).join("")}</div>`;
  const meta = [...(provisional ? [] : [["Number", v.number]]), ["Date", onDay(v.issuedAt)], ["Booking", v.bookingNumber]];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${safe(titleOf(view))} ${safe(v.number)}</title><style>
@page{size:A4;margin:16mm}*{margin:0;box-sizing:border-box}body{font:12px/1.55 "DM Sans",-apple-system,Roboto,sans-serif;color:#27262d}h1{font-size:26px;letter-spacing:-.6px}h2{font-size:12px;color:#65626e;font-weight:600;margin-bottom:2px}
header{display:flex;justify-content:space-between;margin-bottom:28px}.two{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-bottom:28px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:9px 0;border-bottom:1px solid #ebe1d3;vertical-align:top}.n{text-align:right;white-space:nowrap;padding-left:16px}.s{color:#65626e}
.sum{width:55%;margin:12px 0 24px auto}.sum td{border:0;padding:4px 0}.t td{font-weight:700;font-size:14px}</style></head><body>
<header><div><h1>${safe(titleOf(view))}</h1><p class="s">One X Destiny</p></div><table style="width:auto">${meta.map(([k, x]) => `<tr><td class="s" style="border:0;padding:1px 0">${k}</td><td class="n" style="border:0;padding:1px 0 1px 16px"><b>${safe(x)}</b></td></tr>`).join("")}</table></header>
<div class="two">${party("From", v.seller)}${party("Billed to", v.buyer)}</div>
<table><tr><th>What</th>${v.tax ? "<th>SAC</th>" : ""}<th class="n">Qty</th><th class="n">${v.tax ? "Rate" : "Price each"}</th><th class="n">Amount</th></tr>${v.lines.map((l) => `<tr><td><b>${safe(l.description)}</b><p class="s">${safe(l.detail)}</p></td>${v.tax ? `<td>${safe(l.sac ?? "")}</td>` : ""}<td class="n">${l.quantity}</td><td class="n">${exact(l.rate)}</td><td class="n">${exact(l.amount)}</td></tr>`).join("")}</table>
<table class="sum">${sums(view).map((r) => `<tr class="${r.strong ? "t" : ""}"><td>${safe(r.label)}</td><td class="n">${r.value}</td></tr>`).join("")}</table>
<p class="s">In words</p><p>${safe(v.totalInWords)}</p>${v.placeOfSupply ? `<p class="s" style="margin-top:12px">Place of supply: ${safe(v.placeOfSupply.name)} (${safe(v.placeOfSupply.code)})</p>` : ""}
</body></html>`;
}
