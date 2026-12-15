/**
 * Builds and issues a booking's invoice.
 *
 * - The billed part (seller, buyer, lines, tax) is frozen in a snapshot the
 *   first time the invoice is issued, so it never changes afterwards.
 * - Numbers are consecutive per series and financial year, handed out inside
 *   the same transaction that stores the invoice, so a failed or duplicate
 *   issue leaves no gap.
 * - Payments and refunds are read fresh on every view.
 */
import { Prisma, type PrismaClient } from "@prisma/client";
import { allTrips } from "@/data/queries";
import { ORIGINS } from "@/data/origins";
import { OFFLINE_METHOD_LABELS, offlineMethodFromTag } from "@/lib/offline-payment";
import { financialYear, isGstin, paise, rupeesInWords, stateOfGstin } from "./gst";
import { sellerConfig, type SellerConfig } from "./seller";
import type { InvoiceAccount, InvoiceKind, InvoiceLine, InvoiceSnapshot, InvoiceView } from "./types";

type Db = PrismaClient;

/** Money the guest actually paid in, even if some of it went back later. */
const RECEIVED = new Set(["CAPTURED", "REFUNDED", "PARTIAL_REFUND"]);
/** No balance is owed on a trip that won't run. */
const CLOSED = new Set(["CANCELLED", "EXPIRED", "REFUND_PENDING", "REFUNDED"]);

export const invoiceBookingSelect = {
  id: true,
  bookingNumber: true,
  status: true,
  travellers: true,
  leadName: true,
  leadEmail: true,
  leadPhone: true,
  totalAmount: true,
  createdAt: true,
  package: { select: { slug: true, name: true } },
  payments: {
    select: { status: true, amount: true, paymentMethod: true, gatewayPaymentId: true, eventLog: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  },
  refunds: {
    select: { status: true, amount: true, arn: true, createdAt: true, processedAt: true },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.BookingSelect;

export type InvoiceBooking = Prisma.BookingGetPayload<{ select: typeof invoiceBookingSelect }>;

interface CheckoutDetails {
  gstin?: unknown;
  companyName?: unknown;
  roomPreference?: unknown;
  manifest?: unknown;
}

const ONLINE_METHODS: Record<string, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  emi: "EMI",
  paylater: "Pay later",
  demo: "Online payment (demo)",
};

function methodLabel(tag: string | null): string {
  const offline = offlineMethodFromTag(tag);
  if (offline) return OFFLINE_METHOD_LABELS[offline];
  return (tag && ONLINE_METHODS[tag]) || "Online payment";
}

function offlineEntry(eventLog: unknown): { reference: string | null; receivedOn: string | null } {
  const entry = Array.isArray(eventLog)
    ? (eventLog as Record<string, unknown>[]).find((e) => e && e.event === "payment.recorded_offline")
    : undefined;
  return {
    reference: typeof entry?.reference === "string" ? entry.reference : null,
    receivedOn: typeof entry?.receivedOn === "string" ? entry.receivedOn : null,
  };
}

/** The live money picture: what came in, what went back, what is still owed. */
export function accountOf(booking: InvoiceBooking): InvoiceAccount {
  const payments = booking.payments
    .filter((p) => RECEIVED.has(p.status))
    .map((p) => {
      const off = offlineEntry(p.eventLog);
      return {
        date: off.receivedOn ?? p.createdAt.toISOString(),
        method: methodLabel(p.paymentMethod),
        reference: p.gatewayPaymentId ?? off.reference,
        amount: Number(p.amount),
      };
    });
  const refunds = booking.refunds
    .filter((r) => r.status === "PROCESSED" || r.status === "PENDING")
    .map((r) => ({
      date: (r.processedAt ?? r.createdAt).toISOString(),
      status: r.status === "PROCESSED" ? "Paid back" : "In progress",
      reference: r.arn,
      amount: Number(r.amount),
    }));
  const received = paise(payments.reduce((s, p) => s + p.amount, 0));
  const refunded = paise(
    booking.refunds.filter((r) => r.status === "PROCESSED").reduce((s, r) => s + Number(r.amount), 0)
  );
  const total = Number(booking.totalAmount);
  return {
    status: booking.status,
    payments,
    refunds,
    received,
    refunded,
    balanceDue: CLOSED.has(booking.status) ? 0 : Math.max(0, paise(total - received)),
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dayMonthYear(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

function tripDetails(booking: InvoiceBooking, details: CheckoutDetails) {
  const [tripSlug, departureId, originSlug] = booking.package?.slug.split("--") ?? [];
  const trip = allTrips().find((t) => t.slug === tripSlug);
  const departure = trip?.departures.find((d) => d.id === departureId);
  const origin = ORIGINS.find((o) => o.slug === originSlug)?.name ?? null;
  const room = details.roomPreference === "single" ? "Single room" : details.roomPreference ? "Twin share" : null;
  const guests = Array.isArray(details.manifest)
    ? (details.manifest as Array<{ fullName?: unknown }>)
        .map((m) => (typeof m?.fullName === "string" ? m.fullName.trim() : ""))
        .filter(Boolean)
        .slice(0, 40)
    : [];
  return {
    name: trip?.name ?? booking.package?.name ?? "Trip",
    start: departure?.start ?? null,
    end: departure?.end ?? null,
    origin: trip?.transit === null ? null : origin,
    travellers: booking.travellers,
    room,
    guests: guests.length ? guests : [booking.leadName],
  };
}

/** Builds the frozen part of the document. Pure: no database, no clock. */
export function buildSnapshot(args: {
  kind: InvoiceKind;
  number: string;
  issuedAt: Date;
  booking: InvoiceBooking;
  details: CheckoutDetails;
  seller: SellerConfig;
}): InvoiceSnapshot {
  const { kind, booking, details, seller } = args;
  const total = paise(Number(booking.totalAmount));
  const trip = tripDetails(booking, details);
  const qty = Math.max(1, booking.travellers);

  const buyerGstin = typeof details.gstin === "string" && isGstin(details.gstin.trim().toUpperCase())
    ? details.gstin.trim().toUpperCase()
    : null;
  const company = buyerGstin && typeof details.companyName === "string" ? details.companyName.trim().slice(0, 160) : "";

  const dates = trip.start && trip.end ? `${dayMonthYear(trip.start)} to ${dayMonthYear(trip.end)}` : null;
  const detail = [trip.name, dates, trip.origin ? `from ${trip.origin}` : null].filter(Boolean).join(", ");

  let tax: InvoiceSnapshot["tax"] = null;
  let placeOfSupply: InvoiceSnapshot["placeOfSupply"] = null;
  let line: InvoiceLine;

  if (kind === "TAX_INVOICE") {
    // Prices are quoted with GST included, so the tax is taken out of the total.
    const taxable = paise(total / (1 + seller.gstRate / 100));
    const taxTotal = paise(total - taxable);
    // A registered buyer is taxed where they are registered. With no address
    // on record for anyone else, GST law uses the supplier's own state.
    placeOfSupply = buyerGstin ? stateOfGstin(buyerGstin) : seller.party.state ?? null;
    const intra = !!placeOfSupply && placeOfSupply.code === seller.party.state?.code;
    const cgst = intra ? paise(taxTotal / 2) : 0;
    tax = {
      mode: intra ? "intra" : "inter",
      rate: seller.gstRate,
      taxable,
      cgst,
      sgst: intra ? paise(taxTotal - cgst) : 0,
      igst: intra ? 0 : taxTotal,
    };
    line = {
      description: "Tour package",
      detail,
      sac: seller.sac,
      quantity: qty,
      unit: qty === 1 ? "traveller" : "travellers",
      rate: paise(taxable / qty),
      amount: taxable,
    };
  } else {
    line = {
      description: "Tour package, taxes included",
      detail,
      sac: null,
      quantity: qty,
      unit: qty === 1 ? "traveller" : "travellers",
      rate: paise(total / qty),
      amount: total,
    };
  }

  return {
    version: 1,
    kind,
    number: args.number,
    issuedAt: args.issuedAt.toISOString(),
    bookingNumber: booking.bookingNumber,
    bookedAt: booking.createdAt.toISOString(),
    seller: seller.party,
    buyer: {
      name: company || booking.leadName,
      tradeName: company ? `Attn. ${booking.leadName}` : null,
      addressLines: [],
      gstin: buyerGstin,
      state: buyerGstin ? stateOfGstin(buyerGstin) : null,
      email: booking.leadEmail,
      phone: booking.leadPhone,
    },
    placeOfSupply,
    trip,
    lines: [line],
    tax,
    total,
    totalInWords: rupeesInWords(total),
  };
}

/** Bookings made by scripts/seed-invoice-demo.ts. */
export const DEMO_BOOKING_PREFIX = "OXD-BK-DEMO-";
export const isDemoBooking = (bookingNumber: string) => bookingNumber.startsWith(DEMO_BOOKING_PREFIX);

/** "OXD/26-27/0001"; GST allows at most 16 characters. */
export function invoiceNumber(prefix: string, kind: InvoiceKind, fy: string, seq: number): string {
  const head = kind === "RECEIPT" ? `${prefix}R` : prefix;
  const n = String(seq).padStart(4, "0");
  const full = `${head}/${fy}/${n}`;
  return full.length <= 16 ? full : `${head}/${fy.replace("-", "")}/${n}`;
}

const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const isMissingTable = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2021";

async function checkoutDetails(db: Db, bookingNumber: string): Promise<CheckoutDetails> {
  const inquiry = await db.inquiry.findFirst({
    where: { subject: bookingNumber, kind: "TRIP" },
    select: { payload: true },
    orderBy: { createdAt: "asc" },
  });
  return inquiry?.payload && typeof inquiry.payload === "object" ? (inquiry.payload as CheckoutDetails) : {};
}

/**
 * Returns the booking's invoice, issuing it first if needed. Returns null when
 * no money has been received yet, since there is nothing to bill.
 */
export async function getOrIssueInvoice(db: Db, booking: InvoiceBooking, now = new Date()): Promise<InvoiceView | null> {
  const account = accountOf(booking);
  const seller = sellerConfig();
  const want: InvoiceKind = seller.canIssueTaxInvoice ? "TAX_INVOICE" : "RECEIPT";

  let existing: { kind: string; snapshot: Prisma.JsonValue }[];
  try {
    existing = await db.invoice.findMany({ where: { bookingId: booking.id }, select: { kind: true, snapshot: true } });
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    // Before the database update, show an unnumbered receipt rather than nothing.
    if (account.received <= 0) return null;
    const details = await checkoutDetails(db, booking.bookingNumber);
    const invoice = buildSnapshot({ kind: "RECEIPT", number: booking.bookingNumber, issuedAt: now, booking, details, seller });
    return { invoice, account, provisional: true };
  }

  const pick = existing.find((i) => i.kind === "TAX_INVOICE") ?? existing.find((i) => i.kind === want);
  if (pick) return { invoice: pick.snapshot as unknown as InvoiceSnapshot, account, provisional: false };
  if (account.received <= 0) return null;

  const details = await checkoutDetails(db, booking.bookingNumber);
  const fy = financialYear(now);
  // Sample bookings get their own series, so they never take a real invoice number.
  const demo = isDemoBooking(booking.bookingNumber);
  const prefix = demo ? "DEMO" : seller.prefix;
  const series = demo ? `${want}:DEMO:${fy}` : `${want}:${fy}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const snapshot = await db.$transaction(async (tx) => {
        const counter = await tx.invoiceCounter.upsert({
          where: { series },
          create: { series, last: 1 },
          update: { last: { increment: 1 } },
        });
        const number = invoiceNumber(prefix, want, fy, counter.last);
        const snap = buildSnapshot({ kind: want, number, issuedAt: now, booking, details, seller });
        await tx.invoice.create({
          data: {
            invoiceNumber: number,
            kind: want,
            bookingId: booking.id,
            bookingNumber: booking.bookingNumber,
            financialYear: fy,
            sequence: counter.last,
            issuedAt: now,
            snapshot: snap as unknown as Prisma.InputJsonValue,
          },
        });
        return snap;
      });
      return { invoice: snapshot, account, provisional: false };
    } catch (e) {
      if (!isUnique(e)) throw e;
      // Someone issued it at the same moment: theirs stands, and the counter rolled back.
      const raced = await db.invoice.findUnique({
        where: { bookingId_kind: { bookingId: booking.id, kind: want } },
        select: { snapshot: true },
      });
      if (raced) return { invoice: raced.snapshot as unknown as InvoiceSnapshot, account, provisional: false };
    }
  }
  throw new Error("Could not issue an invoice number");
}

/** Called after a booking is confirmed, so the invoice date is the payment date. */
export async function issueInvoiceFor(db: Db, bookingId: string): Promise<void> {
  const booking = await db.booking.findUnique({ where: { id: bookingId }, select: invoiceBookingSelect });
  if (booking) await getOrIssueInvoice(db, booking);
}
