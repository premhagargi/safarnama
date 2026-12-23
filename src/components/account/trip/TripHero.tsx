"use client";

import type { ReactNode } from "react";
import { Scene } from "@/components/art/Scene";
import { TRIP_SPOTS, type TripSpotName } from "@/components/art/trip-spots";
import { TripPhoto } from "@/components/trip/TripPhoto";
import { getDestination } from "@/data/destinations";
import type { Photo } from "@/data/media";
import type { TripTone, TripView } from "@/lib/trip-stage";

const TONE: Record<TripTone, string> = {
  rose: "bg-rose-soft",
  honey: "bg-honey-soft",
  sage: "bg-sage-soft",
  sky: "bg-sky-soft",
  night: "bg-night-900",
  cream: "bg-paper-100",
};

/** What the block shows: the thing being asked for, or nothing, and the photo of the place shows instead. */
function spotFor(view: TripView, refund: boolean): TripSpotName | null {
  if (view.stage === "act") return "passport_slot";
  if (view.stage === "closed") return refund ? "refund" : "cancelled";
  return null;
}

/**
 * The top of a booked trip: what happens next, in one sentence, on the colour
 * of that kind of moment. Everything under it is quieter.
 */
export function TripHero({
  view,
  place,
  refund,
  photo,
  moveId,
  children,
}: {
  view: TripView;
  place: string | null;
  refund: boolean;
  /** A photo of what the headline is about, when there is one. Otherwise the place itself. */
  photo?: Photo | null;
  /** The booking number: the photo travels here from the trips list. */
  moveId?: string;
  children?: ReactNode;
}) {
  const night = view.tone === "night";
  const spot = spotFor(view, refund);
  const words = night ? "text-ivory" : "text-ink";
  const soft = night ? "text-ivory-muted" : "text-ink-soft";
  return (
    <header className={`oxd-block relative -mx-4 -mt-6 overflow-hidden lg:mx-0 lg:mt-0 print:hidden ${TONE[view.tone]} ${words} ${spot || !place ? "" : "lg:grid lg:min-h-[340px] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"}`}>
      <div className={`relative z-10 px-5 pt-6 lg:px-10 lg:pb-12 lg:pt-10 ${spot ? "lg:pr-[19rem]" : place ? `oxd-hero__words pb-9 ${TONE[view.tone]}` : "pb-10"}`}>
        <p className={`text-[0.9375rem] font-medium ${soft}`}>{view.eyebrow}</p>
        <h1 className="mt-1.5 max-w-[17ch] text-[clamp(1.75rem,7.8vw,2.25rem)] font-bold leading-[1.08] tracking-[-0.032em] text-balance lg:max-w-[20ch] lg:text-[2.625rem]">{view.title}</h1>
        {view.lead ? <p className={`mt-2.5 max-w-[42ch] text-base leading-snug lg:text-lg ${soft}`}>{view.lead}</p> : null}
        {children ? <div className="mt-5 flex flex-wrap items-center gap-3">{children}</div> : null}
      </div>
      {spot ? (
        <svg
          viewBox="52 34 304 256"
          aria-hidden="true"
          focusable="false"
          className="ml-auto mr-5 mt-1 h-auto w-[54%] max-w-[230px] lg:absolute lg:bottom-6 lg:right-6 lg:m-0 lg:w-[17rem] lg:max-w-none"
          // Our own static artwork; no user input reaches it.
          dangerouslySetInnerHTML={{ __html: TRIP_SPOTS[spot] }}
        />
      ) : place ? (
        <div data-move={moveId ? `photo:${moveId}` : undefined} className="relative -mt-[var(--bend)] aspect-[360/230] w-full overflow-hidden sm:aspect-[16/7] lg:-ml-[72px] lg:mt-0 lg:aspect-auto lg:w-[calc(100%+72px)]">
          {photo ? (
            <TripPhoto photo={photo} priority sizes="(min-width: 1024px) 460px, 100vw" />
          ) : (
            <Scene destination={getDestination(place)} decorative priority sizes="(min-width: 1024px) 460px, 100vw" className="absolute inset-0 h-full w-full" />
          )}
          {night ? <span aria-hidden className="absolute inset-0 bg-night-900/45" /> : null}
        </div>
      ) : null}
    </header>
  );
}
