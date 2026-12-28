"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
 * A plain horizontal rail at every width: swipe or use the arrows. Page scroll
 * never moves it, so nobody has to get through every trip to carry on down.
 */
function useRail(count: number) {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const list = track.current;
    if (!list) return;
    const update = () =>
      setEdges({
        start: list.scrollLeft <= 1,
        end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1,
      });
    update();
    list.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      resize.disconnect();
    };
  }, [count]);

  const step = (direction: 1 | -1) => {
    const list = track.current;
    if (!list) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    list.scrollBy({ left: direction * list.clientWidth * 0.8, behavior });
  };

  return { track, edges, step };
}

export function UpcomingTripsRail({ trips }: { trips: UpcomingTripCardData[] }) {
  const { track, edges, step } = useRail(trips.length);
  return (
    <section
      className="surface-paper relative z-10 isolate overflow-x-clip pt-14 pb-16 sm:pt-28 sm:pb-20 lg:pt-24 lg:pb-16 border-b border-paper-line"
      aria-labelledby="trips-rail-h"
    >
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
            {!(edges.start && edges.end) && (
              <div className="hidden gap-2.5 md:flex">
                <button type="button" onClick={() => step(-1)} disabled={edges.start} aria-label="Previous trips" className="btn btn-ghost-paper text-xs disabled:opacity-40">
                  <Icon name="arrowLeft" size={16} />
                </button>
                <button type="button" onClick={() => step(1)} disabled={edges.end} aria-label="Next trips" className="btn btn-ghost-paper text-xs disabled:opacity-40">
                  <Icon name="arrow" size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Swipe or arrows; vertical scrolling passes straight over it */}
        <ul
          ref={track}
          className="trips-track no-scrollbar relative flex min-w-0 gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-3 md:scroll-px-8 lg:scroll-px-0 overscroll-x-contain pt-1 pb-4 -mx-3 px-3 md:-mx-8 md:px-8 lg:mx-0 lg:gap-6 lg:px-0 lg:py-0"
        >
          {trips.map((t) => (
            <li
              key={t.key}
              className="snap-start shrink-0 w-[82vw] sm:w-[320px] lg:w-[clamp(300px,23.5vw,380px)]"
            >
              <TripEditorialCard
                tripSlug={t.slug}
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
    </section>
  );
}
