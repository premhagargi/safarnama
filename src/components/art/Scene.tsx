import { DESTINATIONS } from "@/data/destinations";
import { mediaFor, stillFor, thumb, variants } from "@/data/media";
import type { Destination } from "@/data/types";
import { HeroVideo } from "@/components/media/HeroVideo";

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
}: Props) {
  const media = mediaFor(destination.slug);
  const src = stillFor(destination.slug, orientation);
  const alt = decorative ? "" : (orientation === "portrait" ? media.alt.portrait : media.alt.hero) || destination.city;
  const v = src ? variants(src) : null;
  const portraitSrc = artDirected && orientation === "landscape" ? stillFor(destination.slug, "portrait") : null;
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
        <>
          {/* Base Layer: Instant lightweight 640w WebP thumbnail (7KB-30KB).
              Decodes immediately on Frame 1, ensuring the card or hero is NEVER blank. */}
          {baseThumb ? (
            <picture className="pointer-events-none select-none">
              {portraitThumb ? <source media="(max-width: 767px)" type="image/webp" srcSet={portraitThumb} /> : null}
              <img
                src={baseThumb}
                alt=""
                aria-hidden="true"
                loading="eager"
                decoding={priority ? "sync" : "auto"}
                fetchPriority={priority ? "high" : "auto"}
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={focal ? { objectPosition: focal } : undefined}
              />
            </picture>
          ) : null}

          {/* High-Resolution Layer: Full responsive picture with WebP/AVIF variants.
              Smoothly superimposed with zero shift, pop, or layout jitter. */}
          <picture>
            {pv?.hasVariants ? <source media="(max-width: 767px)" type="image/avif" srcSet={pv.avif} sizes={sizes} /> : null}
            {pv?.hasVariants ? <source media="(max-width: 767px)" type="image/webp" srcSet={pv.webp} sizes={sizes} /> : null}
            {v.hasVariants ? <source type="image/avif" srcSet={v.avif} sizes={sizes} /> : null}
            {v.hasVariants ? <source type="image/webp" srcSet={v.webp} sizes={sizes} /> : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={baseThumb ?? v.jpg}
              alt={alt}
              sizes={sizes}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              decoding={priority ? "sync" : "auto"}
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover"
              style={focal ? { objectPosition: focal } : undefined}
            />
          </picture>
        </>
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
