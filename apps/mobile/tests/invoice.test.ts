import { describe, expect, it } from "vitest";
import type { InvoiceView } from "@/lib/invoice/types";
import { invoiceHtml, sums } from "~/features/booked/invoice";

const view: InvoiceView = {
  provisional: false,
  invoice: {
    version: 1, kind: "RECEIPT", number: "OXD/26-27/0001", issuedAt: "2026-12-24", bookingNumber: "OXD-BK-1", bookedAt: "2026-12-24",
    seller: { name: "One X Destiny", addressLines: ["Bagalkot"] }, buyer: { name: "<b>Asha</b> & co", addressLines: [] }, placeOfSupply: null,
    trip: { name: "Spiti", start: null, end: null, origin: null, travellers: 2, room: null, guests: [] },
    lines: [{ description: "Spiti", detail: "2 people", sac: null, quantity: 2, unit: "person", rate: 79900, amount: 159800 }],
    tax: null, total: 159800, totalInWords: "One lakh",
  },
  account: { status: "CONFIRMED", payments: [], refunds: [], received: 159800, refunded: 0, balanceDue: 0 },
};

describe("invoice", () => {
  it("never lets a name become markup in the PDF", () => {
    const html = invoiceHtml(view);
    expect(html).not.toContain("<b>Asha</b>");
    expect(html).toContain("&#60;b&#62;Asha");
  });
  it("shows Indian grouping, and refunds or a balance only when there are any", () => {
    expect(sums(view).map((s) => s.value)).toEqual(["₹1,59,800.00", "₹1,59,800.00"]);
    const split = sums({ ...view, invoice: { ...view.invoice, tax: { mode: "intra", rate: 5, taxable: 100, cgst: 2.5, sgst: 2.5, igst: 0 } }, account: { ...view.account, refunded: 5, balanceDue: 9 } });
    expect(split.map((s) => s.label)).toEqual(["Taxable value", "CGST at 2.50%", "SGST at 2.50%", "Total", "Received", "Refunded", "Still to pay"]);
  });
});
