"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { useOrigin } from "@/components/origin/OriginContext";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { originName } from "@/data/origins";
import type { LeaveTrip, LeaveTripsByCity } from "@/data/leave-trips";
import { rupees } from "@/lib/format";
import { countWord, dateSpan } from "@/lib/leave";
import { HeroSearchBar } from "./HeroSearchBar";

function leaveLine(t: LeaveTrip): string {
  if (t.leave === 0) return "No leave needed.";
  return `${countWord(t.leave)} ${t.leave === 1 ? "day" : "days"} of leave.`;
}

function whenLine(t: LeaveTrip): string {
  const when = `${dateSpan(t.start, t.end, false)}${t.holiday ? `, over ${t.holiday}` : ""}.`;
  return `${when} ${t.type === "tour" ? "A small group, and a host all the way." : "One great stay, just your own group."}`;
}

function Lead({ trip }: { trip: LeaveTrip }) {
  return (
    <div key={trip.href} className="oxd-swap-in">
      <h1 className="text-[clamp(1.7rem,8.1vw,2.5rem)] font-bold leading-[1.08] tracking-[-0.032em] text-ink lg:text-[clamp(2.5rem,4.1vw,4.25rem)] lg:leading-[1.03]">
        <span className="block">{leaveLine(trip)}</span>
        <span className="block">
          {countWord(trip.days)} days in {trip.place}.
        </span>
      </h1>
      <p className="mt-2.5 max-w-[36ch] text-base leading-snug text-ink-soft lg:mt-4 lg:text-lg">{whenLine(trip)}</p>
      <div className="mt-4 flex items-center justify-between gap-4 md:justify-start md:gap-8 lg:mt-7">
        <p className="leading-tight text-ink-soft">
          <span className="tnum block text-xl font-bold tracking-[-0.02em] text-ink lg:text-2xl">{rupees(trip.price)}</span>
          <span className="text-sm">per person</span>
        </p>
        <Link
          href={trip.href}
          className="group inline-flex min-h-12 items-center gap-2.5 rounded-full bg-crimson pl-6 pr-5 text-base font-semibold text-white transition-colors hover:bg-crimson-deep lg:min-h-14 lg:pl-8 lg:pr-7"
        >
          See {trip.place}
          <HouseIcon name="arrowRight" size={20} className="transition-transform duration-base ease-emphasis group-hover:translate-x-1 motion-reduce:transition-none" />
        </Link>
      </div>
    </div>
  );
}

/** Only when nothing at all is open to book. */
function NoDates() {
  return (
    <div>
      <h1 className="text-[clamp(1.7rem,8.1vw,2.5rem)] font-bold leading-[1.08] tracking-[-0.032em] text-ink lg:text-[clamp(2.5rem,4.1vw,4.25rem)]">
        New dates are being fixed.
      </h1>
      <p className="mt-2.5 max-w-[36ch] text-base text-ink-soft lg:text-lg">Tell us where you want to go, and we&rsquo;ll write when it opens.</p>
      <Link href="/enquire/" className="mt-5 inline-flex min-h-12 items-center rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep">
        Tell us where
      </Link>
    </div>
  );
}

/**
 * The home page opens on the easiest trip to say yes to: the one that costs the
 * fewest days of leave from the visitor's city, with that place drawn behind it.
 * The city comes from the picker, and the whole block follows it.
 */
export function HomeHero({ byCity, scenes }: { byCity: LeaveTripsByCity; scenes: Record<string, ReactNode> }) {
  const { origin } = useOrigin();
  const lead: LeaveTrip | undefined = byCity[origin][0];

  return (
    <section aria-label={`Trips from ${originName(origin)}`} className="relative z-20 bg-paper-0">
      <div className="oxd-sky relative isolate flex flex-col overflow-hidden lg:min-h-[max(640px,min(calc(36.2vw+130px),880px))]">
        <div className="wrap relative z-10 px-5 pt-[68px] md:px-8 lg:pt-[100px] xl:px-14">
          <div className="flex min-h-[15.75rem] flex-col lg:max-w-[45vw] 2xl:max-w-[640px]">
            <div className="mb-1.5 flex h-12 items-center justify-between lg:mb-3">
              <OriginPicker look="plain" align="left" />
              <Link href="/search/" aria-label="Search trips" className="grid h-11 w-11 place-items-center rounded-full bg-paper-0 text-ink transition-colors hover:bg-white md:hidden">
                <HouseIcon name="search" size={20} />
              </Link>
            </div>
            {lead ? <Lead trip={lead} /> : <NoDates />}
          </div>
        </div>
        <div key={lead?.destination ?? "none"} className="mt-1 aspect-[360/188] w-full md:aspect-[1440/500] lg:absolute lg:inset-x-0 lg:bottom-0 lg:mt-0 lg:aspect-auto lg:h-[min(36.2vw,100%)]">
          {lead ? scenes[lead.destination] : null}
        </div>
      </div>
      <div className="wrap relative z-30 -mt-9 hidden md:block">
        <HeroSearchBar />
      </div>
    </section>
  );
}
