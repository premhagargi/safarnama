import { sceneSvg, type SceneOptions } from "@/art/scene";
import type { Destination } from "@/data/types";

type Props = SceneOptions & {
  destination: Pick<Destination, "slug" | "accent" | "ground" | "motif" | "city">;
  className?: string;
  /** Plays the bottom-up clip reveal once when scrolled into view. */
  reveal?: boolean;
  decorative?: boolean;
};

/**
 * Renders a destination's engraved-night scene. Server component: the SVG
 * is static markup, so it costs no client JavaScript.
 */
export function Scene({ destination, className = "", reveal, decorative, ...opts }: Props) {
  const svg = sceneSvg(destination, {
    ...opts,
    title: opts.title ?? `${destination.city}, illustrated`,
  });
  const html = decorative ? svg.replace('role="img"', 'aria-hidden="true"') : svg;
  return (
    <div
      className={`art ${reveal ? "gsap-reveal" : ""} ${className}`}
      style={{ background: destination.ground }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
