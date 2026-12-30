/**
 * Money for the owner and the accountant: received, refunded and net by month, and the
 * registers an accountant asks for (payments, refunds, invoices with their GST).
 * Demo payments moved no money, so they're counted apart and never mixed into the real figures.
 */
import type { PrismaClient } from "@prisma/client";
import { DEMO_PAYMENT_PREFIX } from "@/lib/razorpay";
import type { InvoiceSnapshot } from "@/lib/invoice/types";

const DEMO_REFUND_PREFIX = "rfnd_demo_";
const month = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);

export type MonthRow = { month: string; received: number; refunded: number; net: number; demoReceived: number; seatsSold: number; bookings: number };

export async function monthlyFigures(prisma: PrismaClient, months = 12, now = new Date()): Promise<MonthRow[]> {
  const from = new Date(now);
  from.setMonth(from.getMonth() - (months - 1));
  from.setDate(1);
  from.setHours(0, 0, 0, 0);
  const [payments, refunds, bookings] = await Promise.all([
    prisma.payment.findMany({
      where: { status: { in: ["CAPTURED", "REFUNDED", "PARTIAL_REFUND"] }, createdAt: { gte: from } },
      select: { amount: true, createdAt: true, gatewayPaymentId: true },
    }),
    prisma.refund.findMany({ where: { status: "PROCESSED", createdAt: { gte: from } }, select: { amount: true, createdAt: true, processedAt: true, gatewayRefundId: true } }),
    prisma.booking.findMany({ where: { confirmedAt: { gte: from } }, select: { confirmedAt: true, travellers: true, status: true } }),
  ]);
  const rows = new Map<string, MonthRow>();
  for (let i = 0; i < months; i++) {
    const d = new Date(from);
    d.setMonth(from.getMonth() + i);
    const m = month(d);
    rows.set(m, { month: m, received: 0, refunded: 0, net: 0, demoReceived: 0, seatsSold: 0, bookings: 0 });
  }
  for (const p of payments) {
    const r = rows.get(month(p.createdAt));
    if (!r) continue;
    if (p.gatewayPaymentId?.startsWith(DEMO_PAYMENT_PREFIX)) r.demoReceived += Number(p.amount);
    else r.received += Number(p.amount);
  }
  for (const f of refunds) {
    if (f.gatewayRefundId?.startsWith(DEMO_REFUND_PREFIX)) continue;
    const r = rows.get(month(f.processedAt ?? f.createdAt));
    if (r) r.refunded += Number(f.amount);
  }
  for (const b of bookings) {
    if (!b.confirmedAt || b.status === "CANCELLED" || b.status === "REFUNDED") continue;
    const r = rows.get(month(b.confirmedAt));
    if (r) {
      r.seatsSold += b.travellers;
      r.bookings += 1;
    }
  }
  return [...rows.values()].map((r) => ({ ...r, net: r.received - r.refunded }));
}

export type Register = "payments" | "refunds" | "invoices";

/** One register as rows of cells, header first, for a given period (inclusive dates, India time). */
export async function registerRows(prisma: PrismaClient, kind: Register, fromDay: string, toDay: string): Promise<(string | number)[][]> {
  const from = new Date(`${fromDay}T00:00:00+05:30`);
  const to = new Date(`${toDay}T23:59:59.999+05:30`);
  if (kind === "payments") {
    const rows = await prisma.payment.findMany({
      where: { createdAt: { gte: from, lte: to }, status: { in: ["CAPTURED", "REFUNDED", "PARTIAL_REFUND"] } },
      select: { createdAt: true, amount: true, status: true, paymentMethod: true, gatewayPaymentId: true, booking: { select: { bookingNumber: true, leadName: true } } },
      orderBy: { createdAt: "asc" },
    });
    return [
      ["Date", "Booking", "Guest", "Amount (INR)", "Method", "Gateway reference", "Status", "Real money"],
      ...rows.map((p) => [
        p.createdAt.toISOString(), p.booking.bookingNumber, p.booking.leadName, Number(p.amount), p.paymentMethod ?? "",
        p.gatewayPaymentId ?? "", p.status, p.gatewayPaymentId?.startsWith(DEMO_PAYMENT_PREFIX) ? "No (demo)" : "Yes",
      ]),
    ];
  }
  if (kind === "refunds") {
    const rows = await prisma.refund.findMany({
      where: { createdAt: { gte: from, lte: to } },
      select: { refundNumber: true, createdAt: true, processedAt: true, amount: true, deductionAmount: true, status: true, reason: true, gatewayRefundId: true, arn: true, booking: { select: { bookingNumber: true, leadName: true } } },
      orderBy: { createdAt: "asc" },
    });
    return [
      ["Refund", "Asked", "Paid", "Booking", "Guest", "Amount (INR)", "Kept as fee (INR)", "Status", "Reason", "Bank reference", "Real money"],
      ...rows.map((f) => [
        f.refundNumber ?? "", f.createdAt.toISOString(), f.processedAt?.toISOString() ?? "", f.booking.bookingNumber, f.booking.leadName,
        Number(f.amount), Number(f.deductionAmount ?? 0), f.status, f.reason ?? "", f.arn ?? f.gatewayRefundId ?? "",
        f.gatewayRefundId?.startsWith(DEMO_REFUND_PREFIX) ? "No (demo)" : "Yes",
      ]),
    ];
  }
  const rows = await prisma.invoice.findMany({ where: { issuedAt: { gte: from, lte: to } }, orderBy: { issuedAt: "asc" } });
  return [
    ["Invoice", "Kind", "Date", "Booking", "Buyer", "Buyer GSTIN", "Place of supply", "SAC", "Taxable value (INR)", "CGST", "SGST", "IGST", "Total (INR)"],
    ...rows.map((i) => {
      const s = i.snapshot as unknown as InvoiceSnapshot;
      return [
        i.invoiceNumber, i.kind === "TAX_INVOICE" ? "Tax invoice" : "Receipt", i.issuedAt.toISOString(), i.bookingNumber, s?.buyer?.name ?? "",
        s?.buyer?.gstin ?? "", s?.placeOfSupply ? `${s.placeOfSupply.code} ${s.placeOfSupply.name}` : "", s?.lines?.[0]?.sac ?? "",
        s?.tax?.taxable ?? s?.total ?? 0, s?.tax?.cgst ?? 0, s?.tax?.sgst ?? 0, s?.tax?.igst ?? 0, s?.total ?? 0,
      ];
    }),
  ];
}
