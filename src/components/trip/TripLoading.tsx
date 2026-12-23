"use client";

import { useParams } from "next/navigation";
import { ViewTransition } from "react";
import { SoftPhoto } from "@/components/art/CoverPhoto";
import { getDestination } from "@/data/destinations";
import { mediaFor, photosFor } from "@/data/media";
import { allTrips } from "@/data/queries";

/**
 * While a trip page is on its way, its own photo and name are already there,
 * because the list they tapped had both. The tapped photo grows straight into
 * this one, and only the details below wait. Same sizes as the page itself.
 */
export function TripLoading() {
  const { slug } = useParams<{ slug: string }>();
  const trip = allTrips().find((t) => t.slug === slug);
  const photo = trip ? photosFor(trip.destination, getDestination(trip.destination).city)[0] : undefined;
  const [place, ...rest] = trip?.name.split(":") ?? [""];
  const tagline = rest.join(":").trim();
  const bar = "oxd-skeleton rounded-full";

  return (
    <div className="surface-paper min-h-[100svh]" aria-busy="true" aria-label={trip ? `Loading ${trip.name}` : "Loading the trip"}>
      <div className="trip-cover relative isolate flex flex-col justify-end overflow-hidden text-ivory">
        <ViewTransition name={`trip-photo-${slug}`} share={{ "open-trip": "trip-photo", default: "none" }} default="none">
          <div className="absolute inset-0 -z-10 bg-night-900" style={trip ? { background: mediaFor(trip.destination).tone } : undefined}>
            {photo ? <SoftPhoto photo={{ ...photo, alt: "" }} priority /> : null}
            <div className="trip-cover__shade" />
          </div>
        </ViewTransition>
        <div className="trip-cover__words wrap w-full px-5 pb-11 md:px-8 lg:pb-[4.5rem] xl:px-14">
          <p className="trip-cover__place text-[clamp(2.375rem,11.5vw,3.25rem)] font-bold leading-none tracking-[-0.045em] lg:text-[clamp(4rem,6.4vw,6.25rem)] lg:leading-[0.95]">{place.trim()}</p>
          {tagline ? <p className="mt-1 max-w-[70%] text-lg font-semibold leading-snug tracking-[-0.02em] lg:mt-2.5 lg:text-[1.625rem]">{tagline}</p> : null}
        </div>
      </div>
      <div className="trip-sheet">
        <div className="wrap grid gap-5 px-5 pt-5 md:px-8 lg:max-w-none lg:pt-28 xl:px-14">
          <div className="flex justify-between gap-6 pb-2 lg:justify-start lg:gap-14">
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid gap-2">
                <div className={`${bar} h-6 w-20`} />
                <div className={`${bar} h-4 w-14`} />
              </div>
            ))}
          </div>
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-4 border-t border-paper-line/70 pt-4 lg:max-w-xl">
              <div className={`${bar} h-7 w-7`} />
              <div className="grid flex-1 gap-2">
                <div className={`${bar} h-4 w-1/2`} />
                <div className={`${bar} h-4 w-3/4`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
