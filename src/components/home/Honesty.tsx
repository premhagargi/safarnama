import { SectionHead } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";

const ROWS = [
  { show: "Seats available on every date, read from the database", never: "“14 people are looking at this right now”" },
  { show: "A countdown only when a real price step or close is near", never: "Timers that reset when you reload" },
  { show: "“Confirms at 12 travellers · 09 in” when a date isn’t certain yet", never: "Hiding that a departure might not run" },
  { show: "Reviews from verified travellers, with their departure date", never: "Reviews before anyone has travelled" },
  { show: "Price, inclusions, pickup and refund terms on one screen", never: "Fees that appear at the last step" },
];

/** Replaces a testimonial wall before the first departure: the honesty rules, as a ledger. */
export function Honesty() {
  return (
    <section className="surface-paper section border-t border-paper-line" aria-labelledby="honest-title">
      <div className="wrap grid gap-14">
        <SectionHead
          id="honest-title"
          label="No reviews yet — on purpose"
          title={
            <>
              What you’ll see here, <em className="font-normal italic">and what you won’t.</em>
            </>
          }
          intro="Reviews appear after our first departure, from people who actually travelled. Until then, here are the rules the site runs on."
        />
        <div className="gsap-rise overflow-hidden rounded-3xl border border-paper-line bg-paper-0">
          <div className="hidden grid-cols-2 border-b border-paper-line md:grid">
            <p className="t-label px-6 py-4 text-ok-paper">We show</p>
            <p className="t-label border-l border-paper-line px-6 py-4 text-[#a63a2c]">We never show</p>
          </div>
          <ul>
            {ROWS.map((r) => (
              <li key={r.show} className="grid border-b border-paper-line last:border-b-0 md:grid-cols-2">
                <p className="flex gap-3 px-5 py-4 text-[0.9375rem] md:px-6 md:py-5">
                  <Icon name="check" size={18} className="mt-0.5 flex-none text-ok-paper" />
                  <span>{r.show}</span>
                </p>
                <p className="flex gap-3 border-t border-dashed border-paper-line px-5 py-4 text-[0.9375rem] text-ink-muted md:border-l md:border-t-0 md:border-solid md:px-6 md:py-5">
                  <Icon name="close" size={18} className="mt-0.5 flex-none text-[#a63a2c]" />
                  <span className="line-through decoration-[#a63a2c]/40">{r.never}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
