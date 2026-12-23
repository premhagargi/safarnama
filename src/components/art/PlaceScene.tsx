import { PLACES } from "./places";

/**
 * The wide drawing of a place. Decorative: the words beside it name the place.
 * Fills its box from the bottom right, so the land always meets the box's edge
 * and a narrow screen keeps the part that says where this is.
 */
export function PlaceScene({ place, className = "" }: { place: string; className?: string }) {
  const layers = PLACES[place];
  if (!layers) return null;
  return (
    <svg
      viewBox="0 0 1440 520"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
      focusable="false"
      className={`oxd-place h-full w-full ${className}`}
    >
      {layers.map((body, i) => (
        // Our own static artwork; no user input reaches it.
        <g key={i} style={{ ["--layer" as string]: i }} dangerouslySetInnerHTML={{ __html: body }} />
      ))}
    </svg>
  );
}
