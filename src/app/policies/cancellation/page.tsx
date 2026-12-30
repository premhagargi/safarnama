import Link from "next/link";
import { LegalPage, CompanyDetails } from "@/components/legal/LegalPage";
import { pageMetadata } from "@/lib/seo";
import { COOLING_HOURS, COOLING_MIN_DAYS, PROCESSING_FEE_MAX, PROCESSING_FEE_RATE, REFUND_BANK_DAYS, REFUND_START_DAYS, REFUND_TIERS, tierLabel } from "@/lib/cancellation-policy";

export const metadata = pageMetadata({
  title: "Cancellation and refund policy",
  description: "How much you get back if you cancel a One X Destiny trip, how to cancel, and what happens if we change or cancel a departure.",
  path: "/policies/cancellation/",
});

const fee = `${PROCESSING_FEE_RATE * 100}% (at most ₹${PROCESSING_FEE_MAX.toLocaleString("en-IN")})`;

/**
 * The answer most people come for, first: what comes back, by how far off the
 * trip is. Read from the same tiers the cancel button and refunds use.
 */
function RefundSchedule() {
  return (
    <section aria-labelledby="refund-schedule" className="rounded-2xl border border-paper-line bg-paper-0 p-5 sm:p-7">
      <h2 id="refund-schedule" className="t-heading-m text-ink">
        What you get back
      </h2>
      <ol className="mt-5 grid gap-5">
        {REFUND_TIERS.map((t, i) => (
          <li key={t.minDays} className="grid gap-2">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[0.9375rem] leading-snug text-ink-soft">{tierLabel(i)}</span>
              <span className={`shrink-0 text-[1.125rem] font-semibold tabular-nums ${t.percent === 0 ? "text-ink-muted" : "text-ink"}`}>
                {t.percent === 0 ? "No refund" : `${t.percent}%`}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-paper-line" aria-hidden>
              <div className="h-full rounded-full bg-ink" style={{ width: `${t.percent}%` }} />
            </div>
            {t.fee ? <p className="text-[0.8125rem] text-ink-muted">Less a {fee} processing fee.</p> : null}
          </li>
        ))}
      </ol>
      <p className="mt-6 border-t border-paper-line pt-5 text-[0.9375rem] leading-relaxed text-ink-soft">
        Cancel within {COOLING_HOURS} hours of booking, with the trip at least {COOLING_MIN_DAYS} days away, and you get everything back with no fee.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href="/account/trips/" className="btn btn-primary-paper">
          Cancel a booking
        </Link>
        <p className="text-[0.8125rem] text-ink-muted">You see the exact amount before you confirm.</p>
      </div>
    </section>
  );
}

export default function Page() {
  return (
    <LegalPage
      title="Cancellation policy"
      slug="/policies/cancellation/"
      label="Policies"
      intro="What you get back depends on how many days are left before your trip leaves."
      summary={<RefundSchedule />}
      sections={[
        {
          h: "If you cancel",
          p: (
            <p>
              Percentages apply to what you have paid. Days are counted by the calendar in India.
            </p>
          ),
        },
        {
          h: "How to cancel",
          p: (
            <p>
              Sign in, open the booking under <Link href="/account/trips/">your trips</Link> and choose Cancel booking. You see the exact refund before you confirm. If the button isn&rsquo;t offered, <Link href="/support/">send us a request</Link>; the date we receive it is the date of cancellation.
            </p>
          ),
        },
        { h: "How refunds are paid", p: <p>We start a refund within {REFUND_START_DAYS} working days, to the way you paid. Banks and card companies usually take {REFUND_BANK_DAYS} after that.</p> },
        {
          h: "If we cancel or change a trip",
          p: (
            <>
              <p>If we cancel a departure for any reason, you choose between a full refund of what you paid us, with no fee, or a move to another date.</p>
              <p>If a city doesn&rsquo;t reach its minimum number, we tell you at least seven days before departure and either move you onto another city&rsquo;s transport at our cost or refund you in full.</p>
              <p>If we have to change part of an itinerary because of weather, road closures, government orders or other events outside our control, we offer the closest alternative. If the change takes away a major part of the trip and you don&rsquo;t accept the alternative before departure, you get a full refund.</p>
            </>
          ),
        },
        {
          h: "Changing your date or travellers",
          p: <p>Ask us up to 30 days before departure and we move you to another date of the same trip once, without a fee; you pay any difference in price. Members have longer, as set out in their membership. You can give your place to someone else up to 14 days before departure, if their details and documents reach us in time.</p>,
        },
        {
          h: "If your visa is refused",
          p: <p>If a visa for the trip is refused before you travel, we refund what you paid less the visa fee, whatever the date. Send us the refusal so we can start it. This applies when the application was made in time, as your booking page asks.</p>,
        },
        { h: "No-shows and leaving early", p: <p>There is no refund if you don&rsquo;t arrive for departure, are refused boarding or entry because your documents aren&rsquo;t in order, or leave a trip part-way. We recommend travel insurance that covers these.</p> },
        { h: "Questions and complaints", p: <CompanyDetails /> },
      ]}
    />
  );
}
