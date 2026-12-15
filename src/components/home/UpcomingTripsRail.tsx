"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { Reveal } from "@/components/scroll/primitives";
import { TripEditorialCard } from "@/components/trip/TripCard";
import { Icon } from "@/components/ui/Icon";
import type { Destination } from "@/data/types";

export interface UpcomingTripCardData {
  key: string;
  slug: string;
  tripName: string;
  href: string;
  kind: "Tour" | "Vacation";
  days: number;
  destNumber: string;
  destCity: string;
  destination: Destination;
  dates: string;
  cities: string;
  price: string;
  slugs: string[];
  provisional: boolean;
}

/**
 * Desktop: the section holds still and the scroll moves the trips sideways,
 * each photo drifting inside its card for depth. Phones and tablets keep the
 * plain native swipe with snapping: moving the cards while the page scrolls
 * fought the swipe, so nothing animates them there. Reduced motion: a plain rail.
 *
 * The rail is a grid item with min-width 0, so when it stops clipping during
 * the pin it never widens the grid (that pushed "See all" off the screen).
 *
 * The pin goes on an inner wrapper, never on the section React owns, and the
 * effect is a layout effect so GSAP takes its pin spacer out before React
 * removes the page. Pinning the section itself made React fail to remove it
 * when you left the home page by a link, which crashed the next page.
 */
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function useRailScroll(count: number) {
  const section = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);

  useIsoLayoutEffect(() => {
    const el = section.current;
    const list = track.current;
    if (!el || !list) return;
    const mm = gsap.matchMedia(el);

    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      // Measured from the last card, so it stays right when the rail stops clipping.
      const distance = () => {
        const last = list.lastElementChild as HTMLElement | null;
        return last ? Math.max(0, last.offsetLeft + last.offsetWidth - list.clientWidth) : 0;
      };
      if (distance() < 24) return;
      list.setAttribute("data-pinned", "");
      const photos = list.querySelectorAll<HTMLElement>(".oxd-card__media img");
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: el,
          start: "center center",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      });
      tl.to(list, { x: () => -distance() }, 0).fromTo(photos, { xPercent: -6, scale: 1.18 }, { xPercent: 6, scale: 1.18 }, 0);
      return () => list.removeAttribute("data-pinned");
    });

    return () => mm.revert();
  }, [count]);

  return { section, track };
}

export function UpcomingTripsRail({ trips }: { trips: UpcomingTripCardData[] }) {
  const { section, track } = useRailScroll(trips.length);
  return (
    <section
      className="surface-paper relative z-10 isolate overflow-x-clip pt-14 pb-16 sm:pt-28 sm:pb-20 lg:pt-24 lg:pb-16 border-b border-paper-line"
      aria-labelledby="trips-rail-h"
    >
      <div ref={section} className="surface-paper">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-8 lg:gap-10">
        {/* Header bar */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="grid gap-2">
            <h2 data-reveal-item data-split id="trips-rail-h" className="t-display-m max-w-3xl leading-[1.08] text-2xl sm:text-3xl lg:text-4xl text-ink">
              Upcoming trips, <em className="italic text-crimson">on fixed dates.</em>
            </h2>
            <p data-reveal-item className="max-w-2xl text-xs sm:text-sm leading-relaxed text-ink-muted">
              Small groups that travel together. Open a trip to see the seats still free.
            </p>
          </Reveal>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/tours/" className="btn btn-ghost-paper text-xs">
              All tours
            </Link>
            <Link href="/vacations/" className="btn btn-ghost-paper text-xs">
              All vacations
            </Link>
          </div>
        </div>

        {/* Swipe on phones and tablets; the pinned scroll moves it on desktop */}
        <ul
          ref={track}
          className="trips-track no-scrollbar relative flex min-w-0 gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-3 md:scroll-px-8 lg:scroll-px-0 pt-1 pb-4 -mx-3 px-3 md:-mx-8 md:px-8 lg:mx-0 lg:snap-none lg:gap-6 lg:px-0 lg:py-0"
        >
          {trips.map((t) => (
            <li
              key={t.key}
              className="snap-start shrink-0 w-[82vw] sm:w-[320px] lg:w-[clamp(300px,23.5vw,380px)]"
            >
              <TripEditorialCard
                title={t.tripName}
                href={t.href}
                badge={t.kind === "Tour" ? "Small group tour" : "Stay-led vacation"}
                destination={t.destination}
                datesLine={t.dates}
                days={t.days}
                originsLine={t.cities}
                price={t.price}
                sizes="(min-width:1024px) 380px, 82vw"
              />
            </li>
          ))}
        </ul>

        {/* Quiet Action CTA to see more */}
        <div className="flex justify-center pt-1">
          <Link
            href="/tours/"
            className="link-arrow text-crimson"
          >
            See all upcoming departures <Icon name="arrow" size={16} />
          </Link>
        </div>
      </div>
      </div>
    </section>
  );
}
