import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { mediaFor } from "@/data/media";
import type { Destination, Trip } from "@/data/types";
import { tripPath } from "@/data/queries";
import { TripFavouriteButton } from "./TripFavouriteButton";
import { TripCoverFacts } from "./TripInteractive";
import { TripShareButton } from "./TripShareButton";

/**
 * The top of a trip page: the place, filling the first screen. The photo stays
 * sharp where the landmark is and softens towards the bottom, where the words
 * sit straight on it. No panel, no block of colour.
 */
export function TripCover({
  trip,
  destination,
  section,
  photoCount,
  children,
}: {
  trip: Trip;
  destination: Destination;
  section: { name: string; href: string };
  photoCount: number;
  /** The rating line, when the trip has reviews. */
  children?: React.ReactNode;
}) {
  const [place, ...rest] = trip.name.split(":");
  const tagline = rest.join(":").trim();
  // The same photo at the same size each time, so the soft copies come from the browser's cache.
  const media = mediaFor(destination.slug);
  const photo = { destination, artDirected: true, phoneSrc: media.coverPhone, priority: true, decorative: true, sizes: "100vw", className: "trip-cover__photo" } as const;
  const lift = media.lift ?? { phone: 0, wide: 0 };

  return (
    <header id="trip-cover" className="relative isolate flex trip-cover h-[100svh] max-h-[1100px] min-h-[540px] flex-col justify-between overflow-hidden bg-night-900 text-ivory">
      <div className="absolute inset-0 -z-10" style={{ ["--lift-phone" as string]: `${lift.phone * 100}%`, ["--lift-wide" as string]: `${lift.wide * 100}%` }}>
        <Scene {...photo} />
        <div aria-hidden className="trip-cover__soft trip-cover__soft--near"><Scene {...photo} /></div>
        <div aria-hidden className="trip-cover__soft trip-cover__soft--deep"><Scene {...photo} /></div>
        <div aria-hidden className="trip-cover__shade" />
      </div>

      <div className="flex items-center justify-between px-5 pt-[max(0.875rem,env(safe-area-inset-top))] md:px-8 lg:invisible lg:h-[76px]">
        <Link href={section.href} aria-label={`Back to ${section.name.toLowerCase()}`} className="grid h-11 w-11 place-items-center rounded-full bg-paper-0 text-ink transition-transform active:scale-95">
          <HouseIcon name="arrowLeft" size={20} />
        </Link>
        <div className="flex items-center gap-2.5">
          <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="circle" />
          <TripShareButton trip={trip} destination={destination} variant="circle" />
        </div>
      </div>

      <div className="wrap w-full px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-8 lg:pb-14 xl:px-14">
        <h1 className="text-ivory">
          <span className="trip-cover__place block text-[clamp(3rem,15vw,4.25rem)] font-bold leading-[0.98] tracking-[-0.045em] lg:text-[clamp(5rem,8.4vw,8rem)] lg:leading-[0.92]">{place.trim()}</span>
          {tagline ? <span className="mt-1.5 block text-xl font-semibold leading-snug tracking-[-0.02em] lg:mt-3 lg:text-[1.75rem]">{tagline}</span> : null}
        </h1>
        {children}
        <p className="trip-cover__line mt-2.5 max-w-[44ch] text-base leading-snug text-ivory/90 lg:mt-3 lg:text-lg">{trip.subline}</p>
        <div className="mt-5 lg:mt-7">
          <TripCoverFacts trip={trip} photoCount={photoCount} />
        </div>
      </div>
    </header>
  );
}
