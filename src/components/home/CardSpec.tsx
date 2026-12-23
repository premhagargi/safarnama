import Link from "next/link";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { SectionHead } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { getDestination } from "@/data/destinations";

const CALLOUTS = [
  { k: "Yours", v: "Your name, member number, dates and serial, printed for you." },
  { k: "Signed", v: "Your host signs it by hand and gives it to you at the last dinner." },
  { k: "Made well", v: "Thick board the size of a trading card, with a foiled number you can feel." },
  { k: "On your phone", v: "The same card arrives there too, ready to share." },
];

/** The card you bring home: front and back, and what is on it. */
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
    <section className="bg-paper-0 py-16 lg:py-28" aria-labelledby={`card-title-${idSuffix}`}>
      <div className="wrap grid gap-12 px-5 md:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-24 xl:px-14">
        <div className="grid content-start gap-7">
          <SectionHead
            id={`card-title-${idSuffix}`}
            title={
              <>
                Every trip ends with one of these.
              </>
            }
            intro="One card per trip, numbered by destination. You only get it by going."
          />
          <ul className="grid">
            {CALLOUTS.map((c) => (
              <li key={c.k} className="grid gap-0.5 border-b border-paper-line/70 py-4 last:border-b-0 sm:grid-cols-[9rem_1fr] sm:gap-6">
                <span className="text-lg font-semibold tracking-[-0.015em] text-ink">{c.k}</span>
                <span className="text-[1.0625rem] leading-normal text-ink-soft">{c.v}</span>
              </li>
            ))}
          </ul>
          {withLink ? (
            <Link href="/about/#the-card" className="link-arrow self-start">
              More about the card <Icon name="arrow" size={16} />
            </Link>
          ) : null}
        </div>

        
        <figure className="gsap-rise relative grid content-center">
          <div className="relative mx-auto grid w-full max-w-[640px] grid-cols-2 gap-6 sm:gap-12">
            {[
              { side: "Front", node: <CardFront data={data} idSuffix={idSuffix} /> },
              { side: "Back", node: <CardBack data={data} /> },
            ].map((c, i) => (
              <div key={c.side} className="relative">
                <div className="aspect-[63/88] w-full shadow-[0_30px_60px_rgb(22_20_15/0.28)]" style={{ transform: `rotate(${i === 0 ? -2 : 2}deg)` }}>
                  {c.node}
                </div>
                              </div>
            ))}
          </div>
          <figcaption className="sr-only">Front and back of a card from Spiti.</figcaption>
        </figure>
      </div>
    </section>
  );
}
