import Link from "next/link";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { mediaFor, type Photo } from "@/data/media";
import type { Destination, Trip } from "@/data/types";
import { TripCoverStage } from "./TripCoverStage";
import { TripFavouriteButton } from "./TripFavouriteButton";
import { TripShareButton } from "./TripShareButton";

/**
 * The top of a trip page: the place, in the top half of the screen. Each photo
 * stays sharp where the landmark is and softens towards the bottom, where the
 * name sits straight on it. The facts start right below, on a curved edge.
 */
export function TripCover({
  trip,
  destination,
  section,
  photos,
  children,
}: {
  trip: Trip;
  destination: Destination;
  section: { name: string; href: string };
  photos: Photo[];
  /** The rating line, when the trip has reviews. */
  children?: React.ReactNode;
}) {
  const [place, ...rest] = trip.name.split(":");
  const tagline = rest.join(":").trim();

  return (
    <TripCoverStage
      slug={trip.slug}
      tone={mediaFor(trip.destination).tone}
      photos={photos}
      top={
        <div className="flex items-center justify-between px-5 pt-[max(0.875rem,env(safe-area-inset-top))] *:pointer-events-auto md:px-8 lg:invisible lg:h-[76px]">
          <Link href={section.href} data-back aria-label={`Back to ${section.name.toLowerCase()}`} className="grid h-11 w-11 place-items-center rounded-full bg-paper-0 text-ink transition-transform active:scale-95">
            <HouseIcon name="arrowLeft" size={20} />
          </Link>
          <div className="flex items-center gap-2.5">
            <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="circle" />
            <TripShareButton trip={trip} destination={destination} variant="circle" />
          </div>
        </div>
      }
    >
      <div className="min-w-0">
        <h1 className="trip-cover__name text-ivory">
          <span data-move={`name:${trip.slug}`} className="trip-cover__place block w-fit whitespace-nowrap text-[clamp(2.375rem,11.5vw,3.25rem)] font-bold leading-none tracking-[-0.045em] lg:text-[clamp(3.75rem,5.6vw,5.25rem)] lg:leading-[0.95]">{place.trim()}</span>
          {tagline ? <span className="trip-cover__tagline mt-1 block text-lg font-semibold leading-snug tracking-[-0.02em] lg:mt-2.5 lg:text-[1.625rem]">{tagline}</span> : null}
        </h1>
        {children ? <div className="trip-cover__aside *:pointer-events-auto">{children}</div> : null}
      </div>
    </TripCoverStage>
  );
}
