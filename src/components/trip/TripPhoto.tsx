"use client";

import { variants, type Photo } from "@/data/media";

/**
 * One trip photograph as a responsive <picture> (AVIF → WebP → original).
 * Fills its positioned parent unless a className says otherwise.
 */
export function TripPhoto({
  photo,
  sizes,
  priority = false,
  eager = false,
  className = "absolute inset-0 h-full w-full object-cover",
  onFail,
}: {
  photo: Photo;
  sizes: string;
  priority?: boolean;
  /** Load now without raising the fetch priority, for a photo that is about to slide in. */
  eager?: boolean;
  className?: string;
  onFail?: (src: string) => void;
}) {
  const v = variants(photo.src);

  return (
    <picture>
      {v.hasVariants ? <source type="image/avif" srcSet={v.avif} sizes={sizes} /> : null}
      {v.hasVariants ? <source type="image/webp" srcSet={v.webp} sizes={sizes} /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        // A server-rendered image can fail before React attaches onError.
        ref={(img) => {
          if (img?.complete && img.naturalWidth === 0 && img.currentSrc) onFail?.(photo.src);
        }}
        src={photo.src}
        alt={photo.alt}
        sizes={sizes}
        loading={priority || eager ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        draggable={false}
        onError={() => onFail?.(photo.src)}
        className={className}
      />
    </picture>
  );
}
