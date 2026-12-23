import { DESTINATIONS } from "@/data/destinations";
import { mediaFor, stillFor, thumb, variants } from "@/data/media";
import type { Destination } from "@/data/types";
import { HeroVideo } from "@/components/media/HeroVideo";
import { ScenePicture } from "@/components/art/ScenePicture";

type Props = {
  destination: Pick<Destination, "slug" | "accent" | "ground" | "city"> & Partial<Pick<Destination, "number">>;
  className?: string;
  /** Plays the bottom-up clip reveal once when scrolled into view. */
  reveal?: boolean;
  /** Purely decorative: hidden from assistive tech (alt=""). */
  decorative?: boolean;
  /** Which crop of the destination's photography to use. */
  orientation?: "landscape" | "portrait";
  /** Above-the-fold image: load eagerly and at high priority. */
  priority?: boolean;
  /** `sizes` hint so the browser picks the right responsive file. */
  sizes?: string;
  /** CSS object-position, to hold the subject in frame when cropped. */
  focal?: string;
  /** Allow this destination's looping video to play here, if it has one. */
  video?: boolean;
  /**
   * Art direction: on screens under 768px use the destination's portrait
   * photograph instead of cropping the landscape one. Use it on full-bleed
   * openers, where a wide photo cropped to a phone cuts the subject in half.
   */
  artDirected?: boolean;
  /** With `artDirected`: this photo on phones instead of the destination's portrait one. */
  phoneSrc?: string;
};

/**
 * A destination's picture. Server component: renders real photography as a
 * <picture> (AVIF → WebP → JPEG, responsive widths) with no client JS, and
 * layers the destination's looping video on top when one has been added to
 * src/data/media.ts.
 *
 * With no photograph yet it falls back to an atmospheric field — the
 * destination's own colour, grain, and its number — never a drawing.
 *
 * (The legacy illustration options — shift, scale, crop, moon — are accepted
 * so existing call sites compile, and ignored.)
 */
export function Scene({
  destination,
  className = "",
  reveal,
  decorative,
  orientation = "landscape",
  priority = false,
  sizes = "100vw",
  focal,
  video = false,
  artDirected = false,
  phoneSrc,
}: Props) {
  const media = mediaFor(destination.slug);
  const src = stillFor(destination.slug, orientation);
  const alt = decorative ? "" : (orientation === "portrait" ? media.alt.portrait : media.alt.hero) || destination.city;
  const v = src ? variants(src) : null;
  const portraitSrc = artDirected && orientation === "landscape" ? (phoneSrc ?? stillFor(destination.slug, "portrait")) : null;
  const pv = portraitSrc && portraitSrc !== src ? variants(portraitSrc) : null;
  const number = destination.number ?? DESTINATIONS.find((d) => d.slug === destination.slug)?.number;
  const baseThumb = thumb(destination.slug, orientation, 640);
  const portraitThumb = artDirected && orientation === "landscape" ? thumb(destination.slug, "portrait", 640) : null;

  return (
    <div
      className={`art ${reveal ? "gsap-reveal" : ""} ${className}`}
      style={{ background: src ? media.tone : destination.ground }}
      {...(decorative ? { "aria-hidden": true } : {})}
    >
      {src && v ? (
        <ScenePicture
          baseThumb={baseThumb}
          jpg={v.jpg}
          avif={v.avif}
          webp={v.webp}
          hasVariants={v.hasVariants}
          portraitAvif={pv?.avif}
          portraitWebp={pv?.webp}
          hasPortraitVariants={pv?.hasVariants}
          alt={alt}
          sizes={sizes}
          priority={priority}
          focal={focal}
          city={destination.city}
          number={number}
          accent={destination.accent}
          ground={destination.ground}
        />
      ) : (
        <div className="atmosphere absolute inset-0" style={{ ["--a" as string]: destination.accent, ["--g" as string]: destination.ground }}>
          <span className="atmosphere__glow" />
          {number ? <span className="atmosphere__num">{number}</span> : null}
          <span className="atmosphere__city">{destination.city}</span>
        </div>
      )}
      {video && media.video ? <HeroVideo src={media.video} poster={src ?? undefined} /> : null}
    </div>
  );
}
