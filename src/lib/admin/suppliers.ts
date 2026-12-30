/**
 * Suppliers, departure costs and hosts. Three new tables (docs/db/2026-12-30-add-suppliers.sql);
 * until they exist, reads answer `ready: false` and writes say the SQL file needs running.
 */
import type { PrismaClient } from "@prisma/client";
import { sellerConfig } from "@/lib/invoice/seller";

export const SUPPLIER_KINDS = ["HOTEL", "TRANSPORT", "GUIDE", "ACTIVITY", "AIRLINE", "VISA", "OTHER"] as const;
export type SupplierKind = (typeof SUPPLIER_KINDS)[number];
export const KIND_LABEL: Record<SupplierKind, string> = {
  HOTEL: "Stay", TRANSPORT: "Transport", GUIDE: "Guide", ACTIVITY: "Activity", AIRLINE: "Airline", VISA: "Visa agent", OTHER: "Other",
};

/** Prisma's code for a table that isn't there yet. */
export const isMissingTable = (e: unknown) => (e as { code?: string })?.code === "P2021";

const text = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export type SupplierInput = { name: string; kind: SupplierKind; contactName: string | null; phone: string | null; email: string | null; city: string | null; gstin: string | null; notes: string | null };

/** Checks a supplier form; answers the fields to save, or the first problem in plain words. */
export function readSupplier(body: Record<string, unknown> | null): { ok: true; value: SupplierInput } | { ok: false; error: string } {
  const name = text(body?.name, 120);
  if (!name) return { ok: false, error: "Add the supplier's name." };
  const kind = SUPPLIER_KINDS.includes(body?.kind as SupplierKind) ? (body!.kind as SupplierKind) : null;
  if (!kind) return { ok: false, error: "Pick what kind of supplier this is." };
  const email = text(body?.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "That email doesn't look right." };
  const gstin = text(body?.gstin, 15)?.toUpperCase() ?? null;
  if (gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin)) return { ok: false, error: "A GSTIN has 15 letters and numbers, starting with the state code." };
  return { ok: true, value: { name, kind, contactName: text(body?.contactName, 120), phone: text(body?.phone, 30), email, city: text(body?.city, 80), gstin, notes: text(body?.notes, 2000) } };
}

export type CostInput = { label: string; amount: number; perPerson: boolean; supplierId: string | null; dueOn: Date | null; paidOn: Date | null };

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00+05:30`) : null);

export function readCost(body: Record<string, unknown> | null): { ok: true; value: CostInput } | { ok: false; error: string } {
  const label = text(body?.label, 120);
  if (!label) return { ok: false, error: "Say what the cost is for, e.g. Hotel, 4 nights." };
  const amount = Number(body?.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1e9) return { ok: false, error: "Enter the amount in rupees." };
  return { ok: true, value: { label, amount: Math.round(amount * 100) / 100, perPerson: body?.perPerson === true, supplierId: text(body?.supplierId, 40), dueOn: day(body?.dueOn), paidOn: day(body?.paidOn) } };
}

export type Margin = { revenue: number; costs: number; margin: number; marginPct: number | null; travellers: number; unpaidCosts: number };

/** Revenue from confirmed bookings, against fixed costs plus per-traveller costs times travellers. */
export function marginOf(revenue: number, travellers: number, costs: { amount: number; perPerson: boolean; paidOn: Date | string | null }[]): Margin {
  let total = 0;
  let unpaid = 0;
  for (const c of costs) {
    const v = c.perPerson ? c.amount * travellers : c.amount;
    total += v;
    if (!c.paidOn) unpaid += v;
  }
  const margin = revenue - total;
  return { revenue, costs: total, margin, marginPct: revenue > 0 ? Math.round((margin / revenue) * 1000) / 10 : null, travellers, unpaidCosts: unpaid };
}

/**
 * A departure's confirmed revenue and travellers. Prices are GST-inclusive, and
 * the GST is owed to the government, so revenue here is the amount before GST.
 */
export async function departureRevenue(prisma: PrismaClient, departureId: string) {
  const rows = await prisma.booking.findMany({
    where: { status: { in: ["CONFIRMED", "COMPLETED"] }, package: { slug: { startsWith: `${departureId}--` } } },
    select: { totalAmount: true, travellers: true },
  });
  const inclusive = rows.reduce((s, r) => s + Number(r.totalAmount), 0);
  const revenue = Math.round((inclusive / (1 + sellerConfig().gstRate / 100)) * 100) / 100;
  return { revenue, travellers: rows.reduce((s, r) => s + r.travellers, 0) };
}
