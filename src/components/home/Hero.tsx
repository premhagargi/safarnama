import Link from "next/link";
import { Card3D } from "@/components/card/Card3D";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { Meridian } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { NextFromLine } from "./OriginAware";
import { HeroEntrance } from "./HeroEntrance";
import { getDestination } from "@/data/destinations";
import { featureTrip, nextDeparture } from "@/data/queries";
import { dateRange, year } from "@/lib/format";

/**
 * Home hero (Night). Text column carries the H1 and the live next-departure
 * line; the object column holds the Destination Card in 3D — the thing every
 * trip ends with, so the first screen shows the promise, not a stock photo.
 */
export function HomeHero() {
  const trip = featureTrip();
  const dest = getDestination(trip.destination);
  const next = nextDeparture(trip, "bengaluru");
  const card: CardData = {
    destination: dest,
    tripName: "The Old City",
    year: next ? year(next.departure.start) : "2026",
    traveller: "Your name",
    member: "OXD-000037",
    dates: next ? `${dateRange(next.departure.start, next.departure.end)} ${year(next.departure.start)}` : "—",
    from: "Bengaluru",
    serial: `${dest.number} / 0042`,
  };

  return (
    <section className="surface-night relative isolate overflow-hidden" aria-labelledby="hero-title">
      {/* Atmosphere: graticule + low moon glow. Pure CSS — nothing to download. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,#e8e0d2_1px,transparent_1px),linear-gradient(to_bottom,#e8e0d2_1px,transparent_1px)] [background-size:96px_96px] [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_75%)]" />
        <div className="absolute right-[-10%] top-[-20%] h-[90vmin] w-[90vmin] rounded-full bg-[radial-gradient(circle,rgb(199_168_107/0.22),rgb(22_35_63/0.35)_45%,transparent_70%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(transparent,#0b0a08)]" />
      </div>

      <div className="wrap grid items-center gap-14 pb-16 pt-12 md:pt-16 lg:min-h-[calc(100svh-112px)] lg:grid-cols-[1.25fr_0.75fr] lg:gap-10 lg:pb-24 xl:gap-20">
        <HeroEntrance>
          <div className="grid gap-8 lg:gap-10">
            <div className="hero-meridian">
              <Meridian lead end className="max-w-md">
                Destination {dest.number} · {dest.coordinates}
              </Meridian>
            </div>
            <h1 id="hero-title" className="t-display-xl">
              <span className="hero-line hero-line-1">
                <span>Places</span>
              </span>
              <span className="hero-line hero-line-2">
                <span>
                  worth <em className="font-normal italic text-champagne">keeping.</em>
                </span>
              </span>
            </h1>
            <p className="hero-body t-body-l measure max-w-[34rem] text-ivory-muted">
              Tours and Vacations from Bengaluru and across Karnataka, on fixed dates, with a Host on the ground. Every trip ends with a numbered card you keep.
            </p>
            <div className="hero-ctas flex flex-col gap-3 sm:flex-row">
              <Link href="/tours/" className="btn btn-primary-night">
                See Tours <Icon name="arrow" size={16} />
              </Link>
              <Link href="/vacations/" className="btn btn-ghost-night">
                See Vacations
              </Link>
            </div>
            <div className="hero-next border-t border-night-line pt-6">
              <NextFromLine />
            </div>
          </div>
        </HeroEntrance>

        <div className="mx-auto w-full max-w-[260px] sm:max-w-[300px] lg:max-w-[360px]">
          <Card3D label="the card" front={<CardFront data={card} idSuffix="hero" />} back={<CardBack data={card} />} />
        </div>
      </div>
    </section>
  );
}
