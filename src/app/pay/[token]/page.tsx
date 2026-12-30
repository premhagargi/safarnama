/**
 * A friend's share of a group booking, opened from the link the lead sent.
 * Shows the trip, who it's for and the amount, with one button to pay. No sign-in:
 * the address is the key, so it's never indexed or sent on as a referrer.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { PayShareButton } from "@/components/pay/PayShareButton";
import { rupees } from "@/lib/format";
import { dateSpan } from "@/lib/leave";
import { getPrisma } from "@/lib/prisma";
import { PAYMENTS_ENABLED } from "@/lib/payments-mode";
import { tripDates, tripNameOf } from "@/lib/reviews/eligibility";
import { readShareToken } from "@/lib/split-pay";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Pay your share",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function load(token: string) {
  const id = readShareToken(token);
  const prisma = getPrisma();
  if (!id || !prisma) return null;
  const share = await prisma.paymentShare.findUnique({ where: { id } }).catch(() => null);
  if (!share) return null;
  const booking = await prisma.booking.findUnique({
    where: { id: share.bookingId },
    select: { status: true, leadName: true, package: { select: { slug: true, name: true, durationDays: true } } },
  });
  return booking ? { share, booking } : null;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="surface-paper section">
      <div className="wrap">
        <div className="mx-auto grid max-w-xl gap-5">{children}</div>
      </div>
    </section>
  );
}

export default async function PayShare({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await load(token);
  if (!found) {
    return (
      <Shell>
        <h1 className="t-display-m text-ink">This payment link doesn&rsquo;t work</h1>
        <p className="text-ink-soft">Part of it may have been cut off. Ask the person who booked to send it again.</p>
      </Shell>
    );
  }
  const { share, booking } = found;
  const trip = tripNameOf(booking.package.slug, booking.package.name);
  const dates = tripDates(booking.package.slug, booking.package.durationDays);
  const lead = booking.leadName.trim().split(/\s+/)[0];
  const open = ["PENDING", "PAYMENT_INITIATED", "CONFIRMED"].includes(booking.status);
  const amount = Number(share.amount);

  return (
    <Shell>
      <p className="text-sm font-semibold text-ink-muted">{lead} booked this trip for your group</p>
      <h1 className="t-display-m text-ink">{trip}</h1>
      {dates ? <p className="text-lg text-ink-soft">{dateSpan(dates.start, dates.end)} {dates.start.slice(0, 4)}</p> : null}
      <dl className="grid gap-1 rounded-[20px] bg-paper-100/60 p-5">
        <dt className="text-sm text-ink-muted">Share for {share.label}</dt>
        <dd className="text-2xl font-bold text-ink tnum">{rupees(amount)}</dd>
        <dd className="text-sm text-ink-muted">Taxes included</dd>
      </dl>
      {share.paidAt ? (
        <p role="status" className="font-semibold text-ok-paper">
          {share.paidByLead ? `${lead} has paid this share.` : "This share is paid. Thank you."}
        </p>
      ) : !open ? (
        <p className="text-ink-soft">This booking was cancelled, so there&rsquo;s nothing to pay. Ask {lead} if that&rsquo;s a surprise.</p>
      ) : PAYMENTS_ENABLED ? (
        <p className="text-ink-soft">Paying by link is being set up. Ask {lead} or <Link href="/support/" className="underline underline-offset-4">write to us</Link>.</p>
      ) : (
        <div className="grid justify-items-start gap-3">
          <PayShareButton token={token} amount={amount} />
          <p className="text-[0.9375rem] text-ink-muted">
            Demo checkout: no money moves yet. After 48 hours, {lead} pays any share still unpaid.
          </p>
        </div>
      )}
      <p className="text-[0.9375rem] text-ink-muted">
        Questions about the trip? See the <Link href="/policies/cancellation/" className="underline underline-offset-4">cancellation policy</Link> or{" "}
        <Link href="/support/" className="underline underline-offset-4">write to us</Link>.
      </p>
    </Shell>
  );
}
