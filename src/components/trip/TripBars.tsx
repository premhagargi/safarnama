"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import type { Destination, Trip } from "@/data/types";
import { TripFavouriteButton } from "./TripFavouriteButton";
import { TripShareButton } from "./TripShareButton";

/**
 * Phones: once the photo has scrolled off, a solid bar holds the trip's name,
 * the way back, Save and Share. Solid, so nothing ever shows through it.
 */
export function TripTopBar({ trip, destination, back }: { trip: Trip; destination: Destination; back: { name: string; href: string } }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const mark = document.getElementById("trip-bar-mark");
    if (!mark) return;
    const io = new IntersectionObserver(([e]) => setShown(!e.isIntersecting && e.boundingClientRect.top <= 0));
    io.observe(mark);
    return () => io.disconnect();
  }, []);

  return (
    <>
    <span id="trip-bar-mark" aria-hidden className="trip-bar-mark" />
    <div data-shown={shown} inert={!shown || undefined} className="trip-topbar fixed inset-x-0 top-0 z-40 bg-paper-0 pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="flex h-14 items-center gap-1 px-2.5 md:px-6">
        <Link href={back.href} data-back aria-label={`Back to ${back.name.toLowerCase()}`} className="grid h-11 w-11 flex-none place-items-center rounded-full text-ink">
          <HouseIcon name="arrowLeft" size={22} />
        </Link>
        <p data-bar-name className="min-w-0 flex-1 truncate px-1 text-[1.0625rem] font-bold tracking-[-0.015em] text-ink">{trip.name.split(":")[0].trim()}</p>
        <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="bare" />
        <TripShareButton trip={trip} destination={destination} variant="bare" />
      </div>
    </div>
    </>
  );
}

export interface TripTab {
  id: string;
  label: string;
  count?: number;
}

/** The page's parts, always one tap away. The line under the names follows the part on screen. */
export function TripTabs({ tabs }: { tabs: TripTab[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const [siteHeader, setSiteHeader] = useState(true);
  const list = useRef<HTMLUListElement>(null);
  const line = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      // The part whose heading has passed the bars; at the very bottom, the last one.
      const mark = 200;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let now = tabs[0].id;
      for (const t of tabs) {
        const el = document.getElementById(t.id);
        if (el && (atEnd || el.getBoundingClientRect().top <= mark)) now = t.id;
      }
      setActive(now);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    const onHeader = (e: Event) => setSiteHeader(!(e as CustomEvent<{ hidden: boolean }>).detail.hidden);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("oxd-header-visibility", onHeader);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("oxd-header-visibility", onHeader);
    };
  }, [tabs]);

  // Keep the current name in view on narrow screens, without moving the page itself.
  useEffect(() => {
    const row = list.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!row || !tab || !line.current) return;
    const under = line.current;
    const place = () => {
      under.style.transform = `translateX(${tab.offsetLeft}px) scaleX(${tab.offsetWidth / 100})`;
      under.style.opacity = "1";
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(tab);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
    return () => ro.disconnect();
  }, [active]);

  return (
    <nav aria-label="On this page" data-header={siteHeader} className="trip-tabs sticky z-30 -mx-5 border-b border-paper-line bg-paper-0 md:-mx-8 lg:mx-0">
      <ul ref={list} className="no-scrollbar relative flex gap-6 overflow-x-auto px-5 md:px-8 lg:gap-9 lg:px-0">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <li key={t.id} className="flex-none">
              <a
                href={`#${t.id}`}
                aria-current={on ? "true" : undefined}
                className={`flex min-h-12 items-center whitespace-nowrap text-base font-semibold transition-colors ${on ? "text-ink" : "text-ink-muted hover:text-ink"}`}
              >
                {t.label}
                {t.count ? <span className="tnum ml-1.5 text-sm font-medium text-ink-muted">{t.count}</span> : null}
              </a>
            </li>
          );
        })}
        {/* One line that slides from name to name. It is drawn 100px wide and scaled to fit. */}
        <li aria-hidden role="presentation" className="contents"><span ref={line} className="trip-tabs__line" /></li>
      </ul>
    </nav>
  );
}
