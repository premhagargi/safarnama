import Link from "next/link";
import { ParallaxScene } from "@/components/art/ParallaxScene";
import { Meridian } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { getDestination } from "@/data/destinations";
import { featureTrip, tripPath } from "@/data/queries";

/** Editorial spread for the feature trip: named, timed moments instead of sights. */
export function ExperienceSpread() {
  const trip = featureTrip();
  const dest = getDestination(trip.destination);
  return (
    <section className="surface-night section relative overflow-hidden" aria-labelledby="exp-title">
      <div className="wrap grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-20">
        <div className="relative">
          <ParallaxScene destination={dest} idSuffix="spread" scale={1.08} reveal className="frame aspect-[4/5] w-full" />
          <p className="t-meta absolute -bottom-7 left-0 text-ivory-muted">
            Destination {dest.number} · {dest.city} · {dest.coordinates}
          </p>
        </div>
        <div className="grid gap-8">
          <Meridian lead end>The Experience</Meridian>
          <h2 id="exp-title" className="t-display-m">
            Not “visit Charminar”.
            <br />
            <em className="font-normal italic text-champagne">Charminar After Dark.</em>
          </h2>
          <p className="t-body-l measure text-ivory-muted">
            Every ONEX trip is built from named moments, timed for when a place is at its best. Here is how the first one reads.
          </p>
          <ol className="grid border-t border-night-line">
            {trip.experiences.slice(0, 5).map((e) => (
              <li key={e.name} className="grid grid-cols-[96px_1fr] gap-4 border-b border-night-line py-4 sm:grid-cols-[120px_1fr]">
                <span className="t-meta pt-1.5 text-champagne">{e.when}</span>
                <span className="grid gap-1">
                  <span className="font-[family-name:var(--font-display)] text-[1.375rem] font-semibold leading-tight">{e.name}</span>
                  <span className="text-[0.9375rem] text-ivory-muted">{e.line}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link href={tripPath(trip)} className="link-arrow self-start text-ivory">
            {trip.name} <Icon name="arrow" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
