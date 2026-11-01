import Link from "next/link";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { SectionHead } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { getDestination } from "@/data/destinations";

const CALLOUTS = [
  { k: "Format", v: "63 × 88 mm, portrait. Trading-card size, around 600 gsm board." },
  { k: "Foil", v: "Champagne hot-foil on the Meridian and destination number." },
  { k: "Emboss", v: "Blind-embossed destination number you can feel." },
  { k: "Yours", v: "Your name, member number, dates and serial, printed for you." },
  { k: "Signed", v: "Your Host signs it by hand and gives it to you at the last dinner." },
  { k: "Twin", v: "The same card arrives on your phone, ready to share." },
];

/**
 * The card as a specification sheet: front and back with dimension lines
 * and numbered callouts. Paper surface — this is a decision-grade object.
 */
export function CardSpec({ withLink = true, idSuffix = "spec" }: { withLink?: boolean; idSuffix?: string }) {
  const dest = getDestination("spiti");
  const data: CardData = {
    destination: dest,
    tripName: "The Boulder Kingdom",
    year: "2026",
    traveller: "Your name",
    member: "OXD-000037",
    dates: "27–30 NOV 2026",
    from: "Bengaluru",
    serial: `${dest.number} / 0011`,
  };
  return (
    <section className="surface-paper section" aria-labelledby={`card-title-${idSuffix}`}>
      <div className="wrap grid gap-16 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <div className="grid content-start gap-10">
          <SectionHead
            id={`card-title-${idSuffix}`}
            label="The card you keep"
            title={
              <>
                Every trip ends with <em className="font-normal italic">one of these.</em>
              </>
            }
            intro="One card per trip, numbered by destination. You only get it by going — no card for a trip you didn’t take."
          />
          <ol className="grid gap-0 border-t border-paper-line">
            {CALLOUTS.map((c, i) => (
              <li key={c.k} className="grid grid-cols-[44px_88px_1fr] items-baseline gap-3 border-b border-paper-line py-3.5">
                <span className="t-meta text-brass">{String(i + 1).padStart(2, "0")}</span>
                <span className="t-label">{c.k}</span>
                <span className="text-[0.9375rem] text-ink-muted">{c.v}</span>
              </li>
            ))}
          </ol>
          {withLink ? (
            <Link href="/about/#the-card" className="link-arrow self-start">
              More about the card <Icon name="arrow" size={16} />
            </Link>
          ) : null}
        </div>

        {/* Technical drawing */}
        <figure className="gsap-rise relative grid content-center">
          <div className="relative mx-auto grid w-full max-w-[640px] grid-cols-2 gap-6 sm:gap-12">
            {[
              { side: "Front", node: <CardFront data={data} idSuffix={idSuffix} /> },
              { side: "Back", node: <CardBack data={data} /> },
            ].map((c, i) => (
              <div key={c.side} className="relative pb-14 pt-10">
                {/* width dimension */}
                <div aria-hidden className="absolute inset-x-0 top-0 flex items-center gap-2 text-brass">
                  <span className="h-3 w-px bg-current" />
                  <span className="h-px flex-1 bg-current opacity-60" />
                  <span className="t-meta">63 mm</span>
                  <span className="h-px flex-1 bg-current opacity-60" />
                  <span className="h-3 w-px bg-current" />
                </div>
                {i === 1 ? (
                  <div aria-hidden className="absolute -right-5 bottom-14 top-10 hidden flex-col items-center gap-2 text-brass sm:flex">
                    <span className="h-px w-3 bg-current" />
                    <span className="w-px flex-1 bg-current opacity-60" />
                    <span className="t-meta [writing-mode:vertical-rl]">88 mm</span>
                    <span className="w-px flex-1 bg-current opacity-60" />
                    <span className="h-px w-3 bg-current" />
                  </div>
                ) : null}
                <div className="aspect-[63/88] w-full shadow-[0_30px_60px_rgb(22_20_15/0.28)]" style={{ transform: `rotate(${i === 0 ? -2 : 2}deg)` }}>
                  {c.node}
                </div>
                <p className="t-meta absolute bottom-0 left-0 text-ink-muted">{c.side}</p>
              </div>
            ))}
          </div>
          <figcaption className="sr-only">Front and back of a Destination Card, with dimensions.</figcaption>
        </figure>
      </div>
    </section>
  );
}
