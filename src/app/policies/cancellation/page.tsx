import { LegalPage } from "@/components/legal/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Cancellation and refund policy",
  description: "How cancellations, refunds, under-minimum departures and changes work for One X Destiny Tours and Vacations.",
  path: "/policies/cancellation/",
});

const TBC = "To be confirmed";

export default function Page() {
  return (
    <LegalPage
      title="Cancellation policy"
      slug="/policies/cancellation/"
      label="Policies"
      intro="Plain words, one table, nothing hidden. This is how the final policy will be laid out."
      sections={[
        {
          h: "If you cancel",
          p: (
            <>
              <p>Refunds will depend on how far ahead of departure you cancel. The tiers are being finalised and will appear here as a single table:</p>
              <div className="not-prose mt-4 overflow-x-auto rounded-3xl border border-paper-line bg-paper-0">
                <table className="w-full min-w-[420px] text-left text-[0.9375rem] text-ink">
                  <thead className="border-b border-paper-line">
                    <tr className="t-meta text-ink-muted">
                      <th scope="col" className="px-5 py-3 font-medium">When you cancel</th>
                      <th scope="col" className="px-5 py-3 font-medium">Refund</th>
                    </tr>
                  </thead>
                  <tbody>
                    {["Tier 1 — earliest", "Tier 2", "Tier 3", "Tier 4 — closest to departure"].map((t) => (
                      <tr key={t} className="border-b border-paper-line last:border-b-0">
                        <td className="px-5 py-3">{t}</td>
                        <td className="px-5 py-3 text-ink-muted">{TBC}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ),
        },
        {
          h: "If a departure doesn’t reach its minimum",
          p: <p>Seven days before departure, an under-minimum city is either moved onto another city’s transit at One X Destiny’s cost, or cancelled with a full refund and first pick of the next date.</p>,
        },
        { h: "If we have to change something", p: <p>How itinerary changes, substitutions and force majeure are handled. {TBC}.</p> },
        { h: "Changing travellers or dates", p: <p>Whether and how a booking can be transferred or moved. {TBC}.</p> },
        { h: "How refunds are paid", p: <p>Refunds go back to the original payment method. Timelines {TBC.toLowerCase()}.</p> },
      ]}
    />
  );
}
