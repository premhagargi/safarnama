import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";

const ROWS = [
  { show: "The seats really left on every date", never: "“14 people are looking at this right now”" },
  { show: "A countdown only when a price or a date really closes", never: "Timers that reset when you reload" },
  { show: "How many people a date needs before it runs", never: "Hiding that a trip might not run" },
  { show: "Reviews from people who went, with their dates", never: "Reviews before anyone has travelled" },
  { show: "Price, what’s included and refund terms, up front", never: "Fees that appear at the last step" },
];

/** What the site promises to show, beside the tricks it won't use. */
export function Honesty() {
  return (
    <section className="bg-paper-0 pb-16 lg:pb-28" aria-labelledby="honest-title">
      <div className="wrap grid gap-6 px-5 md:px-8 lg:gap-10 xl:px-14">
        <h2 id="honest-title" className="h-section text-ink">What you&rsquo;ll see here, and what you won&rsquo;t</h2>
        <ul className="grid">
          {ROWS.map((r) => (
            <li key={r.show} className="grid gap-2 border-b border-paper-line/70 py-5 first:pt-2 last:border-b-0 md:grid-cols-2 md:gap-12">
              <p className="flex items-start gap-3 text-lg font-semibold leading-snug tracking-[-0.01em] text-ink">
                <HouseIcon name="check" size={22} className="mt-px flex-none text-ok-paper" />
                {r.show}
              </p>
              <p className="flex items-start gap-3 text-[1.0625rem] leading-snug text-ink-muted">
                <span className="sr-only">Never: </span>
                <HouseIcon name="close" size={22} className="flex-none" />
                <span className="line-through decoration-ink-muted/50">{r.never}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
