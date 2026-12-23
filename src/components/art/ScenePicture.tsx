"use client";

import { memo, useState } from "react";

interface ScenePictureProps {
  baseThumb: string | null;
  jpg: string;
  avif: string;
  webp: string;
  hasVariants: boolean;
  portraitAvif?: string;
  portraitWebp?: string;
  hasPortraitVariants?: boolean;
  alt: string;
  sizes: string;
  priority: boolean;
  focal?: string;
  city: string;
  number?: string;
  accent: string;
  ground: string;
}

/**
 * Memoized client image layer for <Scene>:
 * - Prevents image flickering or re-decoding when parent cards re-render
 * - Automatically falls back to the destination atmosphere view if an image fails to load
 */
export const ScenePicture = memo(function ScenePicture({
  baseThumb,
  jpg,
  avif,
  webp,
  hasVariants,
  portraitAvif,
  portraitWebp,
  hasPortraitVariants,
  alt,
  sizes,
  priority,
  focal,
  city,
  number,
  accent,
  ground,
}: ScenePictureProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="atmosphere absolute inset-0"
        style={{ ["--a" as string]: accent, ["--g" as string]: ground }}
      >
        <span className="atmosphere__glow" />
        {number ? <span className="atmosphere__num">{number}</span> : null}
        <span className="atmosphere__city">{city}</span>
      </div>
    );
  }

  return (
    <picture>
      {hasPortraitVariants && portraitAvif ? (
        <source media="(max-width: 767px)" type="image/avif" srcSet={portraitAvif} sizes={sizes} />
      ) : null}
      {hasPortraitVariants && portraitWebp ? (
        <source media="(max-width: 767px)" type="image/webp" srcSet={portraitWebp} sizes={sizes} />
      ) : null}
      {hasVariants && avif ? <source type="image/avif" srcSet={avif} sizes={sizes} /> : null}
      {hasVariants ? <source type="image/webp" srcSet={webp} sizes={sizes} /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        // photo-boot marks a photo as loaded before React wakes up.
        suppressHydrationWarning
        src={baseThumb ?? jpg}
        alt={alt}
        sizes={sizes}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
        className="oxd-photo absolute inset-0 h-full w-full object-cover"
        style={focal ? { objectPosition: focal } : undefined}
      />
    </picture>
  );
});
