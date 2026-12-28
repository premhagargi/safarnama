import type { ReactNode } from "react";
import { Scene } from "@/components/art/Scene";
import { Parallax } from "@/components/scroll/primitives";
import { Breadcrumbs, type Crumb } from "@/components/seo/Breadcrumbs";
import { Meridian } from "@/components/ui/primitives";
import { HeroEntrance } from "@/components/layout/HeroEntrance";
import type { Destination } from "@/data/types";

/**
 * Night opener for index and info pages. With `art` (a destination) it
 * becomes a full-bleed photographic opener whose picture drifts against the
 * scroll; without it, the opener is pure typography on a graticule.
 */
export function PageHero({
  label,
  title,
  intro,
  crumbs,
  art,
  aside,
}: {
  label: string;
  title: ReactNode;
  intro?: ReactNode;
  crumbs: Crumb[];
  art?: Pick<Destination, "slug" | "accent" | "ground" | "city"> & Partial<Pick<Destination, "number">>;
  aside?: ReactNode;
}) {
  const pageKey = `pagehero-${crumbs.map((c) => c.name).join("-").toLowerCase() || "page"}`;

  return (
    <HeroEntrance pageKey={pageKey}>
      <section className={`${art ? "surface-night border-night-line" : "surface-paper border-paper-line"} relative isolate overflow-hidden border-b`}>
        {art ? (
          <div data-hero-bg className="absolute inset-0 -z-20">
            <Parallax speed={0.3} className="absolute -inset-y-[10%] inset-x-0">
              <Scene destination={art} priority artDirected sizes="100vw" decorative className="absolute inset-0" />
            </Parallax>
            <div aria-hidden className="scrim-left absolute inset-0 z-10" />
            <div aria-hidden className="absolute inset-0 z-10 bg-night-900/35" />
            <div aria-hidden className="scrim-bottom absolute inset-0 z-10 opacity-80" />
          </div>
        ) : (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 opacity-[0.35] [background-image:linear-gradient(to_right,#e0d2c0_1px,transparent_1px),linear-gradient(to_bottom,#e0d2c0_1px,transparent_1px)] [background-size:96px_96px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
          />
        )}
        <div
          className={`wrap grid gap-10 pb-14 pt-10 lg:pb-20 lg:pt-14 ${art ? "min-h-[56svh] content-end" : ""} ${
            aside ? "lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16" : ""
          }`}
        >
          <div data-hero-fade className="grid gap-7">
            <Breadcrumbs items={crumbs} tone={art ? "night" : "paper"} />
            <Meridian lead end className="max-w-sm">
              {label}
            </Meridian>
            <h1 className="t-display-l max-w-4xl">{title}</h1>
            {intro ? <div className={`t-body-l measure ${art ? "text-ivory/85" : "text-ink-soft"}`}>{intro}</div> : null}
          </div>
          {aside ?? null}
        </div>
      </section>
    </HeroEntrance>
  );
}
