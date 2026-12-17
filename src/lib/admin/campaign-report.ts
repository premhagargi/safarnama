/**
 * Campaign results: what each source and campaign brought in over a period.
 *
 * Every booking and enquiry in the period is counted once, in exactly one row.
 * Those with no known source sit in "direct", so the totals always match the
 * Bookings page. Paid is money captured; net takes off refunds paid out.
 */
import type { PrismaClient } from "@prisma/client";
import { DIRECT } from "@/lib/campaign-sources";
import { indiaDay } from "@/lib/attribution";
import { DEMO_ORDER_PREFIX } from "@/lib/razorpay";
import { SAMPLE_PREFIX } from "@/lib/sample-bookings";

export type Credit = "last" | "first";

export interface CampaignRow {
  key: string;
  source: string;
  medium: string;
  campaign: string | null;
  clicks: number;
  visits: number;
  enquiries: number;
  bookings: number;
  paidBookings: number;
  paid: number;
  refunded: number;
  net: number;
}

export interface CampaignReport {
  rows: CampaignRow[];
  totals: Omit<CampaignRow, "key" | "source" | "medium" | "campaign">;
  /** Demo-checkout and sample bookings in the period (left out unless asked for). */
  demoBookings: number;
}

const MONEY_IN = new Set(["CAPTURED", "PARTIAL_REFUND", "REFUNDED"]);
const zero = () => ({ clicks: 0, visits: 0, enquiries: 0, bookings: 0, paidBookings: 0, paid: 0, refunded: 0, net: 0 });

export async function campaignReport(
  prisma: PrismaClient,
  { days, credit, includeDemo }: { days: number | null; credit: Credit; includeDemo: boolean }
): Promise<CampaignReport> {
  // Whole India days, today included.
  const firstDay = days ? indiaDay(new Date(Date.now() - (days - 1) * 86_400_000)) : null;
  const since = firstDay ? new Date(`${firstDay}T00:00:00+05:30`) : undefined;
  const period = since ? { createdAt: { gte: since } } : {};

  const [visits, clicks, inquiries, bookings] = await Promise.all([
    prisma.visit.groupBy({ by: ["source", "medium", "campaign"], where: period, _count: { _all: true } }),
    prisma.linkClickDay.groupBy({ by: ["linkId"], where: firstDay ? { day: { gte: firstDay } } : {}, _sum: { clicks: true } }),
    // Each booking also files an enquiry under its own number; that isn't a separate enquiry.
    prisma.inquiry.findMany({
      where: { ...period, OR: [{ subject: null }, { NOT: { subject: { startsWith: "OXD-BK-" } } }] },
      select: { id: true },
    }),
    prisma.booking.findMany({
      where: period,
      select: {
        id: true,
        bookingNumber: true,
        payments: { select: { amount: true, status: true, gatewayOrderId: true } },
        refunds: { where: { status: "PROCESSED" }, select: { amount: true } },
      },
    }),
  ]);
  const links = await prisma.campaignLink.findMany({
    where: { id: { in: clicks.map((c) => c.linkId) } },
    select: { id: true, source: true, medium: true, campaign: true },
  });
  // Conversions are saved just after the booking, so the same start is safe.
  const attributions = new Map((await prisma.attribution.findMany({ where: period })).map((a) => [`${a.kind}:${a.refId}`, a]));

  const rows = new Map<string, CampaignRow>();
  const row = (source: string, medium: string, campaign: string | null) => {
    const key = `${source}|${medium}|${campaign ?? ""}`;
    let r = rows.get(key);
    if (!r) rows.set(key, (r = { key, source, medium, campaign, ...zero() }));
    return r;
  };
  const rowFor = (kind: "BOOKING" | "INQUIRY", id: string) => {
    const a = attributions.get(`${kind}:${id}`);
    if (!a) return row(DIRECT, "none", null);
    return credit === "first" ? row(a.firstSource, a.firstMedium, a.firstCampaign) : row(a.lastSource, a.lastMedium, a.lastCampaign);
  };

  for (const v of visits) row(v.source, v.medium, v.campaign).visits += v._count._all;
  const linkById = new Map(links.map((l) => [l.id, l]));
  for (const c of clicks) {
    const l = linkById.get(c.linkId);
    if (l) row(l.source, l.medium, l.campaign).clicks += c._sum.clicks ?? 0;
  }
  for (const i of inquiries) rowFor("INQUIRY", i.id).enquiries += 1;

  let demoBookings = 0;
  for (const b of bookings) {
    const demo = b.bookingNumber.startsWith(SAMPLE_PREFIX) || b.payments.some((p) => p.gatewayOrderId?.startsWith(DEMO_ORDER_PREFIX));
    if (demo) {
      demoBookings += 1;
      if (!includeDemo) continue;
    }
    const r = rowFor("BOOKING", b.id);
    const paid = b.payments.filter((p) => MONEY_IN.has(p.status)).reduce((sum, p) => sum + Number(p.amount), 0);
    r.bookings += 1;
    if (paid > 0) r.paidBookings += 1;
    r.paid += paid;
    r.refunded += b.refunds.reduce((sum, x) => sum + Number(x.amount), 0);
  }

  const list = [...rows.values()].map((r) => ({ ...r, net: r.paid - r.refunded }));
  list.sort((a, b) => b.net - a.net || b.bookings - a.bookings || b.enquiries - a.enquiries || b.visits - a.visits || a.key.localeCompare(b.key));
  const totals = zero();
  for (const r of list) for (const k of Object.keys(totals) as Array<keyof typeof totals>) totals[k] += r[k];
  return { rows: list, totals, demoBookings };
}
