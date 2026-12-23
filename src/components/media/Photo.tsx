/**
 * Self-hosted editorial photograph (public/media/home). `src` is the base
 * path without extension; every image ships as `<base>.webp` (2000px) and
 * `<base>-sm.webp` (960px), so phones never download the large file.
 */
export function Photo({
  src,
  alt = "",
  sizes = "100vw",
  className = "",
  priority = false,
  position,
}: {
  src: string;
  alt?: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
  position?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img suppressHydrationWarning
      src={`${src}.webp`}
      srcSet={`${src}-sm.webp 960w, ${src}.webp 2000w`}
      sizes={sizes}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={`oxd-photo h-full w-full object-cover ${className}`}
      style={position ? { objectPosition: position } : undefined}
    />
  );
}
