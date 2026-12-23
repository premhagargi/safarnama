import { TripPhoto } from "@/components/trip/TripPhoto";
import { framing, mediaFor, type Photo } from "@/data/media";
import type { Destination } from "@/data/types";

/**
 * One photo filling its frame: sharp at the top, where the landmark is held
 * (see `framing`), softening towards the words at the bottom. The two soft
 * copies are the same file at the same size, so they come from the cache.
 */
export function SoftPhoto({ photo, priority = false, eager = true, onFail }: { photo: Photo; priority?: boolean; eager?: boolean; onFail?: (src: string) => void }) {
  const shared = { photo, priority, eager, sizes: "(max-width: 767px) 170vw, 100vw", className: "trip-cover__photo" } as const;
  const copy = { ...shared, photo: { ...photo, alt: "" } };
  return (
    <span className="absolute inset-0 block overflow-hidden" style={framing(photo.src)}>
      <TripPhoto {...shared} onFail={onFail} />
      <span aria-hidden className="trip-cover__soft trip-cover__soft--near"><TripPhoto {...copy} /></span>
      <span aria-hidden className="trip-cover__soft trip-cover__soft--deep"><TripPhoto {...copy} /></span>
    </span>
  );
}

/** A place filling the block behind some words. The parent is `relative isolate`; no panel, no block of colour. */
export function CoverPhoto({ destination, later = false }: { destination: Destination; /** Further down a page: loads when they get near it. */ later?: boolean }) {
  const media = mediaFor(destination.slug);
  if (!media.hero) return null;
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden" style={{ background: media.tone }}>
      <SoftPhoto photo={{ src: media.hero, alt: "" }} priority={!later} eager={!later} />
      <div className="trip-cover__shade" />
    </div>
  );
}
