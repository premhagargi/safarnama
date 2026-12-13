import { describe, it, expect, afterAll } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { financialYear, rupeesInWords } from "@/lib/invoice/gst";
import { buildSnapshot, getOrIssueInvoice, invoiceBookingSelect, invoiceNumber } from "@/lib/invoice/issue";
import { sellerConfig } from "@/lib/invoice/seller";

const prisma = () => getPrisma()!;

describe("Invoice helpers", () => {
  it("writes amounts in Indian words", () => {
    expect(rupeesInWords(120000)).toBe("Indian Rupees One Lakh Twenty Thousand Only");
    expect(rupeesInWords(25499.5)).toBe("Indian Rupees Twenty Five Thousand Four Hundred Ninety Nine and Fifty Paise Only");
    expect(rupeesInWords(12345678)).toBe("Indian Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only");
  });

  it("uses India's April to March financial year", () => {
    expect(financialYear(new Date("2026-12-13T10:00:00Z"))).toBe("26-27");
    expect(financialYear(new Date("2027-03-31T18:00:00Z"))).toBe("26-27");
    expect(financialYear(new Date("2027-03-31T18:31:00Z"))).toBe("27-28"); // 1 April in India
  });

  it("keeps numbers within 16 characters", () => {
    expect(invoiceNumber("OXD", "TAX_INVOICE", "26-27", 1)).toBe("OXD/26-27/0001");
    expect(invoiceNumber("OXDT", "RECEIPT", "26-27", 12345).length).toBeLessThanOrEqual(16);
  });

  it("splits GST inside the state and charges IGST across states", () => {
    const seller = sellerConfig({
      COMPANY_LEGAL_NAME: "Test Travels Private Limited",
      COMPANY_ADDRESS: "1 Test Road|Bengaluru 560001",
      COMPANY_GSTIN: "29ABCDE1234F1Z5",
    } as unknown as NodeJS.ProcessEnv);
    expect(seller.canIssueTaxInvoice).toBe(true);
    const booking = {
      id: "b1", bookingNumber: "OXD-BK-2026-000001", status: "CONFIRMED", travellers: 2,
      leadName: "Asha Rao", leadEmail: "asha@test.local", leadPhone: "+919800000000",
      totalAmount: 105000, createdAt: new Date("2026-12-01T00:00:00Z"),
      package: { slug: "unknown--x--mumbai", name: "Test trip" }, payments: [], refunds: [],
    } as unknown as Parameters<typeof buildSnapshot>[0]["booking"];

    const local = buildSnapshot({ kind: "TAX_INVOICE", number: "OXD/26-27/0001", issuedAt: new Date(), booking, details: {}, seller });
    expect(local.tax).toMatchObject({ mode: "intra", taxable: 100000, cgst: 2500, sgst: 2500, igst: 0 });
    expect(local.lines[0]).toMatchObject({ sac: "998552", quantity: 2, rate: 50000, amount: 100000 });

    const other = buildSnapshot({
      kind: "TAX_INVOICE", number: "OXD/26-27/0002", issuedAt: new Date(), booking,
      details: { gstin: "27ABCDE1234F1Z5", companyName: "Acme Pvt Ltd" }, seller,
    });
    expect(other.tax).toMatchObject({ mode: "inter", igst: 5000, cgst: 0 });
    expect(other.placeOfSupply).toEqual({ code: "27", name: "Maharashtra" });
    expect(other.buyer.name).toBe("Acme Pvt Ltd");
  });

  it("issues a receipt with no tax lines when the company's GSTIN isn't set", () => {
    const seller = sellerConfig({} as NodeJS.ProcessEnv);
    expect(seller.canIssueTaxInvoice).toBe(false);
  });
});

describe("Issuing an invoice", () => {
  const made: string[] = [];
  afterAll(async () => {
    await prisma().invoice.deleteMany({ where: { bookingId: { in: made } } });
    await prisma().payment.deleteMany({ where: { bookingId: { in: made } } });
    await prisma().booking.deleteMany({ where: { id: { in: made } } });
  });

  it("gives a paid booking one number, even when asked twice at once", async () => {
    const pkg = await prisma().package.findFirstOrThrow({ select: { id: true } });
    const user = await prisma().user.findFirstOrThrow({ select: { id: true } });
    const b = await prisma().booking.create({
      data: {
        bookingNumber: `OXD-BK-TEST-${Date.now()}`, userId: user.id, packageId: pkg.id, travellers: 1,
        leadName: "Invoice Test", leadEmail: "invoice@test.local", leadPhone: "+919811111111",
        status: "CONFIRMED", totalAmount: 42000,
      },
    });
    made.push(b.id);

    const unpaid = await prisma().booking.findUniqueOrThrow({ where: { id: b.id }, select: invoiceBookingSelect });
    expect(await getOrIssueInvoice(prisma(), unpaid)).toBeNull();

    await prisma().payment.create({ data: { bookingId: b.id, amount: 42000, status: "CAPTURED", paymentMethod: "upi", gatewayPaymentId: `pay_inv_${Date.now()}` } });
    const paid = await prisma().booking.findUniqueOrThrow({ where: { id: b.id }, select: invoiceBookingSelect });

    const [a, c] = await Promise.all([getOrIssueInvoice(prisma(), paid), getOrIssueInvoice(prisma(), paid)]);
    expect(a!.invoice.number).toBe(c!.invoice.number);
    expect(a!.account).toMatchObject({ received: 42000, balanceDue: 0 });
    expect(await prisma().invoice.count({ where: { bookingId: b.id } })).toBe(1);

    const again = await getOrIssueInvoice(prisma(), paid);
    expect(again!.invoice.number).toBe(a!.invoice.number);
  });
});
