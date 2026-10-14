import type { ReactNode } from "react";
import { ParallaxScene } from "@/components/art/ParallaxScene";
import { Breadcrumbs, type Crumb } from "@/components/seo/Breadcrumbs";
import { Meridian } from "@/components/ui/primitives";
import type { Destination } from "@/data/types";

/**
 * Night opener for index and info pages. With `art`, the scene sits to the
 * right on desktop and above the text on mobile; without it, the opener is
 * pure typography on the graticule.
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
  art?: Pick<Destination, "slug" | "accent" | "ground" | "motif" | "city">;
  aside?: ReactNode;
}) {
  return (
    <section className="surface-night relative isolate overflow-hidden border-b border-night-line">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.06] [background-image:linear-gradient(to_right,#e8e0d2_1px,transparent_1px),linear-gradient(to_bottom,#e8e0d2_1px,transparent_1px)] [background-size:96px_96px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />
      <div className={`wrap grid gap-10 pb-14 pt-10 lg:pb-20 lg:pt-14 ${art || aside ? "lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16" : ""}`}>
        <div className="grid gap-7">
          <Breadcrumbs items={crumbs} />
          <Meridian lead end className="max-w-sm">
            {label}
          </Meridian>
          <h1 className="t-display-l max-w-4xl">{title}</h1>
          {intro ? <div className="t-body-l measure text-ivory-muted">{intro}</div> : null}
        </div>
        {art ? <ParallaxScene destination={art} idSuffix="pagehero" reveal decorative className="frame order-first aspect-[16/10] w-full lg:order-none lg:aspect-[4/3]" /> : null}
        {aside && !art ? aside : null}
      </div>
    </section>
  );
}
