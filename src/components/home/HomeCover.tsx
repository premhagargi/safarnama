"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { useOrigin } from "@/components/origin/OriginContext";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { originName } from "@/data/origins";
import type { LeaveTrip, LeaveTripsByCity } from "@/data/leave-trips";
import { rupees } from "@/lib/format";
import { countWord } from "@/lib/leave";
import { leaveLine, whenLine } from "./lines";

const title = "text-[clamp(1.625rem,7.7vw,2.5rem)] font-bold leading-[1.04] tracking-[-0.038em] text-ivory lg:text-[clamp(2.75rem,4.3vw,4.125rem)] lg:leading-none";
const button =
  "group inline-flex min-h-12 flex-none items-center gap-2 whitespace-nowrap rounded-full bg-crimson pl-5 pr-4 text-base font-semibold text-white transition-[background-color,transform] hover:bg-crimson-deep active:scale-[0.97] lg:min-h-14 lg:pl-8 lg:pr-7";

/**
 * Home opens on a place, in the top half of the screen: the trip that costs the
 * fewest days of leave from the visitor's city. Search and the other trips start
 * right below it, on the same curved edge as a trip page.
 */
export function HomeCover({ byCity, photos }: { byCity: LeaveTripsByCity; photos: Record<string, ReactNode> }) {
  const { origin } = useOrigin();
  const lead: LeaveTrip | undefined = byCity[origin][0];

  return (
    // Above what follows, so the list of cities can open over it.
    <section aria-label={`Trips from ${originName(origin)}`} className="trip-cover home-cover relative isolate z-20 flex flex-col justify-end bg-night-900 text-ivory">
      <div key={lead?.destination ?? "none"} data-move={lead ? `photo:${lead.slug}` : undefined} className="absolute inset-0 isolate -z-10">
        {lead ? photos[lead.destination] : null}
      </div>
      <div className="wrap w-full px-5 pb-11 md:px-8 lg:pb-[84px] xl:px-14">
        <div className="mb-0.5 flex h-11 items-center lg:mb-2">
          <OriginPicker look="plain" tone="night" align="left" />
        </div>
        {lead ? (
          <div key={lead.href} className="oxd-swap-in md:flex md:items-end md:justify-between md:gap-12">
            <div>
              <h1 className={title}>
                <span className="block">{leaveLine(lead)}</span>
                <span className="block">
                  {countWord(lead.days)} days in <span data-move={`name:${lead.slug}`} className="inline-block">{lead.place}</span>.
                </span>
              </h1>
              <p className="home-cover__when mt-2 text-[0.9375rem] leading-snug text-ivory lg:mt-3.5 lg:text-lg">{whenLine(lead)}</p>
            </div>
            <div className="mt-3.5 flex items-center justify-between gap-4 md:mt-0 md:flex-none lg:gap-7">
              <p className="leading-tight">
                <span data-move={`price:${lead.slug}`} className="tnum block w-fit text-xl font-bold tracking-[-0.02em] lg:text-3xl">{rupees(lead.price)}</span>
                <span className="text-sm text-ivory">per person</span>
              </p>
              <Link href={lead.href} className={button}>
                See {lead.place}
                <HouseIcon name="arrowRight" size={20} className="transition-transform duration-base ease-emphasis group-hover:translate-x-1 motion-reduce:transition-none" />
              </Link>
            </div>
          </div>
        ) : (
          <div>
            <h1 className={title}>New dates are being fixed.</h1>
            <p className="mt-2 max-w-[38ch] text-base text-ivory lg:text-lg">Tell us where you want to go, and we&rsquo;ll write when it opens.</p>
            <Link href="/enquire/" className={`${button} mt-4`}>
              Tell us where
              <HouseIcon name="arrowRight" size={20} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
