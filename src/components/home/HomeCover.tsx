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
import { leaveLine, whenLine } from "./HomeHero";
import { HeroSearchBar } from "./HeroSearchBar";

const title = "text-[clamp(1.7rem,8.4vw,2.9rem)] font-bold leading-[1.02] tracking-[-0.04em] text-ivory lg:text-[clamp(3.25rem,5.4vw,5.25rem)] lg:leading-[0.98]";
const button = "group inline-flex min-h-13 items-center gap-2 whitespace-nowrap rounded-full bg-crimson pl-4 pr-3.5 min-[360px]:gap-2.5 min-[360px]:pl-6 min-[360px]:pr-5 text-base font-semibold text-white transition-colors hover:bg-crimson-deep lg:min-h-14 lg:pl-8 lg:pr-7";

/**
 * Home, opening on a place that fills the screen: the trip that costs the
 * fewest days of leave from the visitor's city, with the words on the photo.
 */
export function HomeCover({ byCity, photos }: { byCity: LeaveTripsByCity; photos: Record<string, ReactNode> }) {
  const { origin } = useOrigin();
  const lead: LeaveTrip | undefined = byCity[origin][0];

  return (
    <section aria-label={`Trips from ${originName(origin)}`} className="relative z-20 bg-paper-0">
      <div className="trip-cover relative isolate flex h-[100svh] max-h-[1100px] min-h-[540px] flex-col justify-end bg-night-900 text-ivory">
        <div key={lead?.destination ?? "none"} className="contents">
          {lead ? photos[lead.destination] : null}
        </div>
        <div className="wrap w-full px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] md:px-8 md:pb-24 lg:pb-28 xl:px-14">
          <div className="mb-1 flex h-12 items-center justify-between md:mb-2">
            <OriginPicker look="plain" tone="night" align="left" drop="up" />
            <Link href="/search/" aria-label="Search trips" className="grid h-11 w-11 place-items-center rounded-full bg-ivory/20 text-ivory transition-colors hover:bg-ivory/30 md:hidden">
              <HouseIcon name="search" size={20} />
            </Link>
          </div>
          {lead ? (
            <div key={lead.href} className="oxd-swap-in lg:flex lg:items-end lg:justify-between lg:gap-12">
              <div>
                <h1 className={title}>
                  <span className="block">{leaveLine(lead)}</span>
                  <span className="block">
                    {countWord(lead.days)} days in {lead.place}.
                  </span>
                </h1>
                <p className="trip-cover__line mt-3 max-w-[38ch] text-base leading-snug text-ivory/90 lg:mt-5 lg:max-w-[52ch] lg:text-lg">{whenLine(lead)}</p>
              </div>
              <div className="mt-5 flex items-center justify-between gap-4 lg:mt-0 lg:flex-none lg:gap-7">
                <p className="leading-tight">
                  <span className="tnum block text-2xl font-bold tracking-[-0.02em] lg:text-3xl">{rupees(lead.price)}</span>
                  <span className="text-sm text-ivory/85">per person</span>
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
              <p className="mt-3 max-w-[38ch] text-base text-ivory/90 lg:text-lg">Tell us where you want to go, and we&rsquo;ll write when it opens.</p>
              <Link href="/enquire/" className={`${button} mt-5`}>
                Tell us where
                <HouseIcon name="arrowRight" size={20} />
              </Link>
            </div>
          )}
        </div>
      </div>
      <div className="wrap relative z-30 -mt-[60px] hidden md:block">
        <HeroSearchBar />
      </div>
    </section>
  );
}
