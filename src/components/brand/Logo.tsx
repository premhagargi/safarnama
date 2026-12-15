import Link from "next/link";

interface LogoProps {
  tone?: "night" | "paper";
  asLink?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  priority?: boolean;
}

/** Official brand logo: One X Destiny wordmark */
export function Logo({
  tone = "night",
  asLink = true,
  size = "md",
  className = "",
  priority = false,
}: LogoProps) {
  const isNight = tone === "night";
  const logoSrc = isNight ? "/brand/logo-light.png" : "/brand/logo-dark.png";

  const sizeClasses = {
    sm: "h-8 sm:h-9 w-auto",
    md: "h-9 sm:h-10 lg:h-12 w-auto",
    lg: "h-11 sm:h-12 lg:h-14 w-auto",
    xl: "h-14 sm:h-16 lg:h-20 w-auto",
  }[size];

  const mark = (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoSrc}
        alt="One X Destiny"
        width={2000}
        height={750}
        loading={priority ? "eager" : "lazy"}
        className={`${sizeClasses} object-contain transition-opacity duration-quick select-none`}
        style={{ aspectRatio: "2000 / 750" }}
      />
    </span>
  );

  if (!asLink) return mark;
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center shrink-0 transition-opacity hover:opacity-85"
      aria-label="One X Destiny — home"
    >
      {mark}
    </Link>
  );
}

/** Official brand icon: stylized X emblem */
export function BrandIcon({
  tone = "night",
  size = 28,
  className = "",
}: {
  tone?: "night" | "paper";
  size?: number;
  className?: string;
}) {
  const isNight = tone === "night";
  const iconSrc = isNight ? "/brand/icon-light.png" : "/brand/icon-dark.png";

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={iconSrc}
      alt="One X Destiny icon"
      width={1088}
      height={672}
      style={{
        width: size,
        height: "auto",
        aspectRatio: "1088 / 672",
      }}
      className={`object-contain inline-block select-none ${className}`}
    />
  );
}

/** OX monogram / icon badge — used as subtle seal and secondary mark. */
export function Monogram({
  size = 32,
  tone = "night",
}: {
  size?: number;
  tone?: "night" | "paper";
}) {
  return <BrandIcon size={size} tone={tone} />;
}


