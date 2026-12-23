"use client";

import { useCallback, useEffect, useRef, useState, ViewTransition } from "react";
import { SoftPhoto } from "@/components/art/CoverPhoto";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import type { Photo } from "@/data/media";
import { openPhotos, PHOTOS_CLOSED } from "./TripGallery";

/**
 * The trip's photos across the top of its page. The phone's own sideways
 * scroll moves them, so a swipe is never mistaken for a tap and scrolling
 * down is never blocked. A tap opens the same full-screen gallery the rest of
 * the page uses, on the photo being shown. The name stays put while photos
 * move, and shrinks into the top bar as the page scrolls (globals.css).
 */
export function TripCoverStage({
  slug,
  tone,
  photos,
  top,
  children,
}: {
  slug: string;
  /** The photo's main colour, shown until it arrives. */
  tone: string;
  photos: Photo[];
  top: React.ReactNode;
  children: React.ReactNode;
}) {
  const header = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  /** How far along the row photos have been fetched: the next one is always ready before it is swiped to. */
  const [reach, setReach] = useState(0);
  const usable = photos.filter((p, i) => i === 0 || !failed.includes(p.src));
  const count = usable.length;
  const onFail = useCallback((src: string) => setFailed((prev) => (prev.includes(src) ? prev : [...prev, src])), []);

  useEffect(() => {
    // Once the page itself has loaded, fetch the second photo.
    const next = () => setReach((r) => Math.max(r, 1));
    if (document.readyState === "complete") {
      const t = setTimeout(next, 300);
      return () => clearTimeout(t);
    }
    window.addEventListener("load", next, { once: true });
    return () => window.removeEventListener("load", next);
  }, []);

  const go = useCallback((to: number, smooth = true) => {
    const el = row.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: to * el.clientWidth, behavior: smooth && !reduced ? "smooth" : "instant" });
  }, []);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const at = Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
      setIndex(at);
      setReach((r) => Math.max(r, at + 1));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  // Closing the gallery comes back to the photo that was open in it.
  useEffect(() => {
    const onClosed = (e: Event) => {
      const at = usable.findIndex((p) => p.src === (e as CustomEvent<{ src: string }>).detail.src);
      if (at < 0) return;
      setReach((r) => Math.max(r, at + 1));
      go(at, false);
      const slides = row.current?.children;
      if (row.current?.contains(document.activeElement)) (slides?.[at] as HTMLElement | undefined)?.focus({ preventScroll: true });
    };
    window.addEventListener(PHOTOS_CLOSED, onClosed);
    return () => window.removeEventListener(PHOTOS_CLOSED, onClosed);
  }, [usable, go]);

  // Where the name has to end up for the scroll to carry it into the top bar.
  useEffect(() => {
    const el = header.current;
    const measure = () => {
      const name = el?.querySelector<HTMLElement>(".trip-cover__name");
      const place = el?.querySelector<HTMLElement>(".trip-cover__place");
      const bar = document.querySelector<HTMLElement>(".trip-topbar");
      const target = bar?.querySelector<HTMLElement>("[data-bar-name]");
      if (!el || !name || !place || !bar || !target || bar.offsetHeight === 0) return;
      const from = name.getBoundingClientRect();
      const middle = from.top + window.scrollY + place.offsetHeight / 2;
      const root = document.documentElement.style;
      root.setProperty("--name-end", `${Math.round(middle - (bar.offsetHeight - 28))}px`);
      root.setProperty("--name-x", `${(target.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(target).paddingLeft) - from.left).toFixed(1)}px`);
      root.setProperty("--name-scale", (Number.parseFloat(getComputedStyle(target).fontSize) / Number.parseFloat(getComputedStyle(place).fontSize)).toFixed(4));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (el) ro.observe(el);
    return () => {
      ro.disconnect();
      for (const v of ["--name-end", "--name-x", "--name-scale"]) document.documentElement.style.removeProperty(v);
    };
  }, []);

  // Pulled down past the top, the photo stretches a little under the finger and settles back.
  useEffect(() => {
    const el = header.current;
    const photo = stage.current;
    if (!el || !photo || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let startY: number | null = null;
    let startX = 0;
    let pulling = false;
    const onStart = (e: TouchEvent) => {
      startY = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
      startX = e.touches[0].clientX;
    };
    const onMove = (e: TouchEvent) => {
      if (startY === null) return;
      const dy = e.touches[0].clientY - startY;
      if (!pulling && (dy < 8 || Math.abs(e.touches[0].clientX - startX) > dy || window.scrollY > 0)) return;
      pulling = true;
      const pull = Math.max(0, dy);
      photo.style.transition = "none";
      photo.style.scale = (1 + 0.16 * (1 - Math.exp(-pull / 260))).toFixed(4);
    };
    const onEnd = () => {
      startY = null;
      if (!pulling) return;
      pulling = false;
      photo.style.transition = "scale 420ms cubic-bezier(0.22, 1, 0.36, 1)";
      photo.style.scale = "1";
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  const arrow =
    "pointer-events-auto grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-night-900/55 text-ivory transition-colors hover:bg-night-900/80 disabled:cursor-default disabled:opacity-40";

  return (
    <header ref={header} id="trip-cover" className="trip-cover relative isolate flex flex-col justify-between overflow-hidden text-ivory">
      <ViewTransition name={`trip-photo-${slug}`} share={{ "open-trip": "trip-photo", default: "none" }} default="none">
        <div ref={stage} className="trip-cover__stage absolute inset-0 -z-10" style={{ background: tone }}>
          <div
            ref={row}
            role="group"
            aria-roledescription="carousel"
            aria-label={`Photos, ${index + 1} of ${count}`}
            className="no-scrollbar absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain"
            onKeyDown={(e) => {
              const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              const to = index + by;
              if (!by || to < 0 || to >= count) return;
              e.preventDefault();
              setReach((r) => Math.max(r, to + 1));
              go(to);
              (row.current?.children[to] as HTMLElement | undefined)?.focus({ preventScroll: true });
            }}
          >
            {usable.map((photo, i) => (
              <button
                key={photo.src}
                type="button"
                tabIndex={i === index ? 0 : -1}
                onClick={() => openPhotos(photo.src)}
                aria-label={`Open photo ${i + 1} of ${count}: ${photo.alt}`}
                className="trip-cover__slide relative isolate h-full w-full flex-none cursor-zoom-in snap-center snap-always overflow-hidden"
              >
                {i <= reach ? <SoftPhoto photo={photo} priority={i === 0} onFail={onFail} /> : null}
              </button>
            ))}
          </div>
          <div aria-hidden className="trip-cover__shade" />
          <div aria-hidden className="trip-cover__dusk" />
        </div>
      </ViewTransition>

      <div className="trip-cover__buttons pointer-events-none relative">{top}</div>

      <div className="trip-cover__words wrap pointer-events-none relative w-full px-5 pb-11 md:px-8 lg:pb-[4.5rem] xl:px-14">
        <div className="flex items-end justify-between gap-4 lg:gap-12">
          {children}
          {count > 1 ? (
            <div className="trip-cover__aside flex flex-none items-center gap-2.5">
              <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous photo" className={`${arrow} hidden lg:grid`}>
                <HouseIcon name="chevronLeft" size={22} />
              </button>
              <button type="button" onClick={() => go(index + 1)} disabled={index === count - 1} aria-label="Next photo" className={`${arrow} hidden lg:grid`}>
                <HouseIcon name="chevronRight" size={22} />
              </button>
              <button
                type="button"
                onClick={() => openPhotos(usable[index].src)}
                aria-label={`Photo ${index + 1} of ${count}. Open the gallery`}
                className="pointer-events-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-night-900/55 px-4 text-[0.9375rem] font-semibold text-ivory transition-colors hover:bg-night-900/80 lg:min-h-12 lg:px-5 lg:text-base"
              >
                <HouseIcon name="photos" size={20} />
                <span className="tnum">{index + 1} / {count}</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
