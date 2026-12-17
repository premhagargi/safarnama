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

export default function Page() {
  return (
    <LegalPage
      title="Cancellation policy"
      slug="/policies/cancellation/"
      label="Policies"
      intro="What you get back depends on how many days are left before your trip leaves."
      sections={[
        {
          h: "If you cancel",
          p: (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-paper-line">
                      <th scope="col" className="py-2 pr-4 font-semibold text-ink">When you cancel</th>
                      <th scope="col" className="py-2 font-semibold text-ink">You get back</th>
                    </tr>
                  </thead>
                  <tbody>
                    {REFUND_TIERS.map((t, i) => (
                      <tr key={t.minDays} className="border-b border-paper-line">
                        <td className="py-2 pr-4">{tierLabel(i)}</td>
                        <td className="py-2">{t.percent === 0 ? "No refund" : t.fee ? `${t.percent}%, less a ${fee} processing fee` : `${t.percent}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                If you cancel within {COOLING_HOURS} hours of booking, and the trip is at least {COOLING_MIN_DAYS} days away, you get everything back with no fee. Percentages apply to what you have paid. Days are counted by the calendar in India.
              </p>
            </>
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
        { h: "No-shows and leaving early", p: <p>There is no refund if you don&rsquo;t arrive for departure, are refused boarding or entry because your documents aren&rsquo;t in order, or leave a trip part-way. We recommend travel insurance that covers these.</p> },
        { h: "Questions and complaints", p: <CompanyDetails /> },
      ]}
    />
  );
}
