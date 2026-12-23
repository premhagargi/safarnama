import type { ReactNode } from "react";
import { Scene } from "@/components/art/Scene";
import { Breadcrumbs, type Crumb } from "@/components/seo/Breadcrumbs";
import type { Destination } from "@/data/types";

const TONE = {
  sky: "bg-sky-soft",
  honey: "bg-honey-soft",
  sage: "bg-sage-soft",
  rose: "bg-rose-soft",
  cream: "bg-paper-100",
} as const;

/**
 * The top of an index or info page: one plain sentence on a block of colour,
 * curved like home's. With `art`, a photo of that place sits below it on
 * phones and beside it on wide screens.
 */
export function PageHero({
  title,
  intro,
  crumbs,
  art,
  aside,
  tone = "sky",
}: {
  title: ReactNode;
  intro?: ReactNode;
  crumbs: Crumb[];
  art?: Pick<Destination, "slug" | "accent" | "ground" | "city"> & Partial<Pick<Destination, "number">>;
  aside?: ReactNode;
  tone?: keyof typeof TONE;
}) {
  return (
    <section className="bg-paper-0">
      <div className={`oxd-hero relative overflow-hidden ${art ? "lg:min-h-[clamp(400px,34vw,520px)]" : ""}`}>
        <div className={`relative z-10 ${TONE[tone]} ${art ? "oxd-hero__words lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[62%] lg:items-center" : ""}`}>
          <div
            className={
              art
                ? "px-5 pb-12 pt-3 md:px-8 lg:w-full lg:pb-14 lg:pl-[max(32px,calc((100vw-1440px)/2+32px))] lg:pr-[14%] lg:pt-8 xl:pl-[max(56px,calc((100vw-1440px)/2+56px))]"
                : `wrap px-5 pb-14 pt-3 md:px-8 lg:pb-24 lg:pt-8 xl:px-14 ${aside ? "lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-end lg:gap-16" : ""}`
            }
          >
            <div>
              <Breadcrumbs items={crumbs} tone="paper" />
              <h1 className="mt-3 max-w-[17ch] text-[clamp(2rem,8.6vw,2.625rem)] font-bold leading-[1.06] tracking-[-0.034em] text-ink text-balance lg:mt-6 lg:text-[clamp(2.75rem,4.1vw,3.75rem)] lg:leading-[1.02]">
                {title}
              </h1>
              {intro ? <div className="mt-3 max-w-[52ch] text-base leading-relaxed text-ink-soft lg:mt-5 lg:text-lg">{intro}</div> : null}
            </div>
            {aside ? <div className="mt-6 lg:mt-0">{aside}</div> : null}
          </div>
        </div>
        {art ? (
          <div className="relative -mt-[var(--bend)] aspect-[360/250] w-full overflow-hidden bg-paper-100 md:aspect-[16/8] lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:aspect-auto lg:w-[56%]">
            <Scene destination={art} priority decorative sizes="(min-width: 1024px) 56vw, 100vw" className="absolute inset-0 h-full w-full" />
          </div>
        ) : null}
      </div>
    </section>
  );
}
