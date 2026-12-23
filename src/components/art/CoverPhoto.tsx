import { Scene } from "./Scene";
import { mediaFor } from "@/data/media";
import type { Destination } from "@/data/types";

/**
 * A place filling the whole block behind some words. The photo stays sharp
 * where the landmark is and softens towards the bottom, where the words sit
 * straight on it. The parent is `relative isolate`; no panel, no block of colour.
 */
export function CoverPhoto({ destination, later = false }: { destination: Destination; /** Further down a page: loads when they get near it. */ later?: boolean }) {
  const { coverPhone, lift = { phone: 0, wide: 0 } } = mediaFor(destination.slug);
  // The same photo at the same size each time, so the soft copies come from the browser's cache.
  const photo = { destination, artDirected: true, phoneSrc: coverPhone, priority: !later, decorative: true, sizes: "100vw", className: "trip-cover__photo" } as const;
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden" style={{ ["--lift-phone" as string]: `${lift.phone * 100}%`, ["--lift-wide" as string]: `${lift.wide * 100}%` }}>
      <Scene {...photo} />
      <div aria-hidden className="trip-cover__soft trip-cover__soft--near"><Scene {...photo} /></div>
      <div aria-hidden className="trip-cover__soft trip-cover__soft--deep"><Scene {...photo} /></div>
      <div aria-hidden className="trip-cover__shade" />
    </div>
  );
}
