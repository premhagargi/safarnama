"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { PhotoStack, type PhotoStackHandle } from "@/components/media/PhotoStack";
import type { Photo } from "@/data/media";
import { withGsap } from "@/lib/gsap-later";
import { canFly, fitInside, flyPhoto, type Box, type Flight } from "@/lib/photo-flight";
import { TripPhoto } from "./TripPhoto";

/** Tile spans on the 4 × 2 desktop grid, keyed by how many photos are shown. */
const LAYOUTS: Record<number, string[]> = {
  1: ["col-span-4 row-span-2"],
  2: ["col-span-2 row-span-2", "col-span-2 row-span-2"],
  3: ["col-span-2 row-span-2", "col-span-2", "col-span-2"],
  4: ["col-span-2 row-span-2", "col-span-1", "col-span-1", "col-span-2"],
};

const IN_VIEWER = "oxdPhotos";
/** The viewer's bars have set heights, so a photo knows where it will land before the viewer exists. */
const TOP_BAR = 72;
const BOTTOM_BAR = 144;
const VIEWER_BACK = "var(--color-night-900)";

/** Where the viewer will show a photo of this shape on this screen. */
function viewerBox(img: HTMLImageElement): Box {
  const side = window.matchMedia("(min-width: 1024px)").matches ? 96 : 0;
  const stage = { left: side, top: TOP_BAR, width: window.innerWidth - side * 2, height: window.innerHeight - TOP_BAR - BOTTOM_BAR };
  return fitInside(stage, img.naturalWidth, img.naturalHeight);
}

const MOBILE_FRAME = "h-[min(88vw,420px)] rounded-3xl";

/** The "double-tap or pinch" hint shows the first time the viewer opens in a browser session. */
const ZOOM_HINT_KEY = "oxd:zoom-hint";
function zoomHintSeen(): boolean {
  try {
    return sessionStorage.getItem(ZOOM_HINT_KEY) === "1";
  } catch {
    return false;
  }
}
function markZoomHintSeen() {
  try {
    sessionStorage.setItem(ZOOM_HINT_KEY, "1");
  } catch {
    /* storage blocked: the hint simply shows again */
  }
}

/**
 * As the page scrolls past the photos: on wide screens the cover photo drifts
 * and pulls back inside its tile, on phones the photo frame eases back a
 * little. Transforms only, scrubbed to the scroll; off for reduced motion.
 */
function useGalleryScroll(
  mobileRef: React.RefObject<HTMLDivElement | null>,
  gridRef: React.RefObject<HTMLDivElement | null>
) {
  useEffect(() => {
    return withGsap(({ gsap }) => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1024px)", () => {
        const grid = gridRef.current;
        const cover = grid?.querySelector<HTMLElement>("button:first-child img");
        if (!grid || !cover) return;
        gsap.fromTo(
          cover,
          { yPercent: 0, scale: 1.12 },
          {
            yPercent: 8,
            scale: 1,
            ease: "none",
            scrollTrigger: { trigger: grid, start: "top 30%", end: "bottom top", scrub: 0.5 },
          }
        );
      });
      mm.add("(prefers-reduced-motion: no-preference) and (max-width: 1023.98px)", () => {
        const frame = mobileRef.current;
        if (!frame) return;
        gsap.to(frame, {
          scale: 0.92,
          opacity: 0.55,
          ease: "none",
          scrollTrigger: { trigger: frame, start: "top 15%", end: "bottom top", scrub: 0.4 },
        });
      });
      return () => mm.revert();
    });
  }, [mobileRef, gridRef]);
}

/**
 * Desktop: one large photo, two small, one wide, with "Show all".
 * Mobile: an inset swipeable photo with a counter. Both open the full-screen viewer.
 */
export function TripGallery({
  photos,
  title,
  moveId,
  mobileControls,
}: {
  photos: Photo[];
  title: string;
  /** The trip's slug: its photo on a list grows into the one here. */
  moveId: string;
  /** Back / save / share, floated over the photo below lg. */
  mobileControls?: React.ReactNode;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const [open, setOpen] = useState<{ at: number; flight?: Flight; standIn?: string } | null>(null);
  const [slide, setSlide] = useState(0);
  const onFail = useCallback((src: string) => {
    setFailed((prev) => (prev.includes(src) ? prev : [...prev, src]));
  }, []);

  const mobileRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  useGalleryScroll(mobileRef, gridRef);

  const usable = photos.filter((p) => !failed.includes(p.src));
  const tiles = usable.slice(0, 4);
  const spans = LAYOUTS[tiles.length];

  /** The photo on the page, big enough on screen to grow from or shrink back to. */
  const photoAt = (i: number): HTMLElement | null => {
    const frame = window.matchMedia("(min-width: 1024px)").matches
      ? gridRef.current?.querySelectorAll<HTMLElement>(":scope > button")[i]
      : mobileRef.current?.querySelector<HTMLElement>("[data-photo-frame]");
    const r = frame?.getBoundingClientRect();
    return frame && r && r.width > 0 && r.bottom > 0 && r.top < window.innerHeight ? frame : null;
  };

  // The viewer gets its own step in the browser's history, so the phone's Back closes it and not the page.
  const openAt = (i: number) => {
    if (open) return;
    window.history.pushState({ ...window.history.state, [IN_VIEWER]: true }, "");
    const frame = photoAt(i);
    const img = frame?.querySelector<HTMLImageElement>('[aria-hidden="false"] img') ?? frame?.querySelector("img");
    if (!frame || !img?.complete || !img.naturalWidth || !canFly()) return setOpen({ at: i });
    const flight = flyPhoto({
      src: img.currentSrc,
      small: frame.getBoundingClientRect(),
      full: viewerBox(img),
      radius: Number.parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0,
      opening: true,
      host: document.body,
      backdrop: VIEWER_BACK,
    });
    // The viewer is built only once the photo is already moving.
    void flight.started.then(() => setOpen({ at: i, flight, standIn: img.currentSrc }));
  };

  return (
    <>
      {/* Mobile */}
      <div ref={mobileRef} className="relative origin-top px-5 lg:hidden">
        <div data-photo-frame data-move={`photo:${moveId}`} className="rounded-3xl">
        <PhotoStack
          count={usable.length}
          index={Math.min(slide, Math.max(0, usable.length - 1))}
          onIndexChange={setSlide}
          label={`${title} photos`}
          onTap={openAt}
          className={`bg-paper-100 ${MOBILE_FRAME}`}
          slideClassName="rounded-3xl bg-paper-100"
          renderSlide={(i, active) => (
            <button
              type="button"
              aria-label={`Open photo ${i + 1} of ${usable.length}: ${usable[i].alt}`}
              tabIndex={active ? 0 : -1}
              className="relative block h-full w-full cursor-pointer"
            >
              <TripPhoto photo={usable[i]} priority={i === 0} eager sizes="(min-width: 1024px) 1px, 100vw" onFail={onFail} />
            </button>
          )}
        />
        </div>
        {mobileControls ? (
          <div className="move-buttons pointer-events-none absolute inset-x-8 top-3 flex items-center justify-between [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
            {mobileControls}
          </div>
        ) : null}
        {usable.length > 1 ? (
          <button
            type="button"
            onClick={() => openAt(slide)}
            className="move-count tnum absolute bottom-3 right-8 cursor-pointer rounded-full bg-night-900/75 px-3.5 py-2 t-body-sm font-semibold text-ivory backdrop-blur-xs"
          >
            {Math.min(slide + 1, usable.length)} / {usable.length} photos
          </button>
        ) : null}
      </div>

      {/* Desktop */}
      <div className="relative hidden lg:block">
        <div ref={gridRef} className="gallery-in grid h-[440px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-[28px]">
          {spans
            ? tiles.map((photo, i) => (
                <button
                  key={photo.src}
                  type="button"
                  onClick={() => openAt(i)}
                  data-move={i === 0 ? `photo:${moveId}` : undefined}
                  aria-label={`Open photo ${i + 1} of ${usable.length}: ${photo.alt}`}
                  className={`photo-zoom relative min-h-0 cursor-pointer overflow-hidden bg-paper-100 ${spans[i]}`}
                >
                  <TripPhoto photo={photo} priority={i === 0} sizes="576px" onFail={onFail} />
                </button>
              ))
            : null}
        </div>
        {usable.length > 1 ? (
          <button
            type="button"
            onClick={() => openAt(0)}
            className="absolute bottom-4 right-4 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-paper-line bg-paper-0/95 px-4 t-body-sm font-semibold text-ink shadow-md transition-colors hover:bg-paper-100"
          >
            <Icon name="copy" size={16} />
            Show all {usable.length} photos
          </button>
        ) : null}
      </div>

      {open !== null && usable.length > 0 ? (
        <Lightbox
          photos={usable}
          title={title}
          start={Math.min(open.at, usable.length - 1)}
          flight={open.flight}
          standIn={open.standIn}
          onLeaving={(last) => {
            // The photo on the page follows the one you closed full screen on.
            flushSync(() => setSlide(last));
            return photoAt(last);
          }}
          onClose={() => {
            setOpen(null);
            if (window.history.state?.[IN_VIEWER]) window.history.back();
          }}
        />
      ) : null}
    </>
  );
}

function Lightbox({
  photos,
  title,
  start,
  flight,
  standIn,
  onLeaving,
  onClose,
}: {
  photos: Photo[];
  title: string;
  start: number;
  /** The photo on its way here from the page. The viewer shows itself once it has landed. */
  flight?: Flight;
  /** The file it travelled with, kept underneath until the sharper one is in. */
  standIn?: string;
  /** Gives the photo's place on the page to go back to, if it is on screen. */
  onLeaving: (index: number) => HTMLElement | null;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(start);
  const [landed, setLanded] = useState(!flight);
  const [prevIndex, setPrevIndex] = useState(start);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const [isInteracting, setIsInteracting] = useState(false);
  // The viewer only mounts in the browser, so storage can be read straight away.
  const [showZoomHint] = useState(() => !zoomHintSeen());
  useEffect(() => markZoomHintSeen(), []);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<PhotoStackHandle>(null);
  const touchX = useRef<number | null>(null);
  const pinchRef = useRef<{ dist: number; startScale: number } | null>(null);
  const panTouchRef = useRef<{ x: number; y: number; startPanX: number; startPanY: number } | null>(null);
  const lastTouchTimeRef = useRef<number>(0);
  const tapRef = useRef<{ t: number; x: number; y: number } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const last = photos.length - 1;

  // Reset zoom and pan whenever index changes
  if (index !== prevIndex) {
    setPrevIndex(index);
    setScale(1);
    setPan({ x: 0, y: 0 });
    setOrigin({ x: 50, y: 50 });
    setIsInteracting(false);
  }

  const resetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
    setOrigin({ x: 50, y: 50 });
    setIsInteracting(false);
  }, []);

  // Arrows and keys move through the stack with the same animation as a swipe.
  const step = useCallback((by: 1 | -1) => stackRef.current?.go(by), []);
  const leaving = useRef(false);
  // Closing through the dialog (not by unmounting) returns focus to the opener.
  const close = () => {
    const dialog = dialogRef.current;
    if (!dialog?.open || leaving.current) return;
    leaving.current = true;
    const photo = dialog.querySelector<HTMLElement>("[data-viewer-photo]");
    const img = photo?.querySelector<HTMLImageElement>("img.oxd-photo") ?? photo?.querySelector("img");
    // The page gets its scrollbar back before the photo's place on it is measured.
    document.documentElement.classList.remove("lock-scroll");
    const home = onLeaving(index);
    const quick = { duration: 110, easing: "ease-out", fill: "both" } as const;
    if (!canFly()) return dialog.close();
    if (!home || !photo || !img?.naturalWidth) {
      dialog.animate({ opacity: [1, 0] }, { ...quick, duration: 160 }).finished.then(() => dialog.close(), () => dialog.close());
      return;
    }
    // From wherever it is now, zoomed or not.
    const at = photo.getBoundingClientRect();
    const side = Number.parseFloat(getComputedStyle(img).paddingLeft) * (at.width / photo.offsetWidth);
    const full = fitInside({ left: at.left + side, top: at.top, width: at.width - side * 2, height: at.height }, img.naturalWidth, img.naturalHeight);
    for (const el of dialog.querySelectorAll("[data-viewer-part]")) el.animate({ opacity: [1, 0] }, quick);
    dialog.style.background = "transparent";
    const back = flyPhoto({
      src: img.currentSrc,
      small: home.getBoundingClientRect(),
      full,
      radius: Number.parseFloat(getComputedStyle(home).borderTopLeftRadius) || 0,
      opening: false,
      host: dialog,
      backdrop: VIEWER_BACK,
    });
    void back.finished.then(() => dialog.close());
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.documentElement.classList.add("lock-scroll");
    return () => document.documentElement.classList.remove("lock-scroll");
  }, []);

  // The photo has landed: the viewer comes up over it, looking the same, and brings its buttons.
  useEffect(() => {
    if (!flight) return;
    let gone: ReturnType<typeof setTimeout> | undefined;
    void flight.finished.then(() => {
      setLanded(true);
      gone = setTimeout(flight.remove, 180);
    });
    return () => {
      clearTimeout(gone);
      flight.remove();
    };
  }, [flight]);

  // Back closes the viewer; the photo it was on is kept.
  useEffect(() => {
    const onBack = () => closeRef.current();
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  useEffect(() => {
    const strip = thumbsRef.current;
    const thumb = strip?.children[index] as HTMLElement | undefined;
    if (strip && thumb) {
      strip.scrollTo({ left: thumb.offsetLeft - strip.clientWidth / 2 + thumb.clientWidth / 2, behavior: "smooth" });
    }
  }, [index]);

  const handleDesktopZoomClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Ignore synthetic click events fired immediately after a touch gesture
    if (e.timeStamp - lastTouchTimeRef.current < 400) return;

    if (scale > 1) {
      resetZoom();
      return;
    }

    zoomAt(e.clientX, e.clientY);
  };

  const zoomAt = (x: number, y: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      const xPct = Math.max(0, Math.min(100, ((x - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((y - rect.top) / rect.height) * 100));
      setOrigin({ x: xPct, y: yPct });
    } else {
      setOrigin({ x: 50, y: 50 });
    }
    setPan({ x: 0, y: 0 });
    setScale(2.2);
  };

  /** Two quick taps in the same spot zoom in there, and out again. */
  const noteTap = (x: number, y: number, now: number) => {
    const last = tapRef.current;
    if (last && now - last.t < 320 && Math.hypot(x - last.x, y - last.y) < 32) {
      tapRef.current = null;
      if (scale > 1) resetZoom();
      else zoomAt(x, y);
    } else tapRef.current = { t: now, x, y };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    lastTouchTimeRef.current = e.timeStamp;
    touchStartRef.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (scale <= 1) {
        const rect = stageRef.current?.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;
          setOrigin({
            x: Math.max(0, Math.min(100, ((midX - rect.left) / rect.width) * 100)),
            y: Math.max(0, Math.min(100, ((midY - rect.top) / rect.height) * 100)),
          });
        }
      }
      pinchRef.current = { dist: Math.max(1, dist), startScale: scale };
      panTouchRef.current = null;
      touchX.current = null;
      setIsInteracting(true);
      return;
    }

    if (e.touches.length === 1) {
      if (scale > 1) {
        panTouchRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          startPanX: pan.x,
          startPanY: pan.y,
        };
        touchX.current = null;
        setIsInteracting(true);
      } else {
        touchX.current = e.touches[0].clientX;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    lastTouchTimeRef.current = e.timeStamp;
    if (e.touches.length === 2 && pinchRef.current) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const nextScale = Math.max(
        1,
        Math.min(3, pinchRef.current.startScale * (dist / pinchRef.current.dist))
      );
      setScale(nextScale);
      if (nextScale <= 1) {
        setPan({ x: 0, y: 0 });
      }
      return;
    }

    if (e.touches.length === 1 && scale > 1 && panTouchRef.current) {
      const dx = e.touches[0].clientX - panTouchRef.current.x;
      const dy = e.touches[0].clientY - panTouchRef.current.y;
      const rect = stageRef.current?.getBoundingClientRect();
      const maxX = rect ? rect.width * scale * 0.55 : 400;
      const maxY = rect ? rect.height * scale * 0.55 : 400;
      setPan({
        x: Math.max(-maxX, Math.min(maxX, panTouchRef.current.startPanX + dx)),
        y: Math.max(-maxY, Math.min(maxY, panTouchRef.current.startPanY + dy)),
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    lastTouchTimeRef.current = e.timeStamp;
    if (e.touches.length < 2) {
      pinchRef.current = null;
    }
    if (e.touches.length === 0) {
      const t = e.changedTouches[0];
      const from = touchStartRef.current;
      if (t && from && Math.hypot(t.clientX - from.x, t.clientY - from.y) < 10) noteTap(t.clientX, t.clientY, e.timeStamp);
      else tapRef.current = null;
      panTouchRef.current = null;
      setIsInteracting(false);
      // Swiping between photos is handled by the photo stack itself.
      touchX.current = null;
    }
  };

  const arrow =
    "absolute top-1/2 z-10 grid h-14 w-14 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-night-line bg-night-900/70 text-ivory transition-colors hover:bg-night-800";

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClose={() => {
        onClose();
      }}
      aria-label={`${title} photos`}
      style={{ gridTemplateRows: `${TOP_BAR}px minmax(0,1fr) ${BOTTOM_BAR}px` }}
      className={`surface-night fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 p-0 transition-opacity duration-[140ms] backdrop:bg-transparent open:grid ${landed ? "opacity-100" : "opacity-0"}`}
    >
      <div data-viewer-part className="flex items-center justify-between px-4 py-3 lg:px-6">
        <p className="tnum t-body-sm font-semibold" aria-live="polite">
          {index + 1} / {photos.length}
        </p>
        <button
          type="button"
          // A touch closes on lift, so a tap the browser drops as a click still closes the viewer.
          onPointerUp={(e) => {
            if (e.pointerType !== "mouse") close();
          }}
          onClick={close}
          aria-label="Close photos"
          className="grid h-12 w-12 cursor-pointer place-items-center rounded-full border border-night-line transition-colors hover:bg-night-800"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div
        ref={stageRef}
        data-viewer-part
        className="relative min-h-0 overflow-hidden touch-none select-none"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <PhotoStack
          ref={stackRef}
          count={photos.length}
          index={index}
          onIndexChange={setIndex}
          disabled={scale > 1}
          label={`${title} photos`}
          className="h-full w-full"
          slideClassName="bg-night-900"
          renderSlide={(i, active) => (
            // Every card keeps the same elements, so the photo is never remounted when it becomes the top card.
            <div
              data-viewer-photo={active ? "" : undefined}
              onClick={active ? handleDesktopZoomClick : undefined}
              className={`relative h-full w-full ${active ? (scale > 1 ? "cursor-zoom-out" : "cursor-zoom-in") : ""} ${
                active && !isInteracting ? "transition-transform duration-quick ease-standard" : ""
              }`}
              style={
                active
                  ? {
                      transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
                      transformOrigin: `${origin.x}% ${origin.y}%`,
                    }
                  : undefined
              }
            >
              {standIn && i === start ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={standIn} alt="" className="absolute inset-0 h-full w-full object-contain lg:px-24" />
              ) : null}
              <TripPhoto
                photo={photos[i]}
                eager
                // Zoomed in, the browser fetches a sharper copy.
                sizes={active && scale > 1 ? "220vw" : "100vw"}
                className="absolute inset-0 h-full w-full object-contain lg:px-24"
              />
            </div>
          )}
        />
        {index > 0 ? (
          <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={`${arrow} left-3 lg:left-5`}>
            <Icon name="chevron" size={20} className="rotate-90" />
          </button>
        ) : null}
        {index < last ? (
          <button type="button" onClick={() => step(1)} aria-label="Next photo" className={`${arrow} right-3 lg:right-5`}>
            <Icon name="chevron" size={20} className="-rotate-90" />
          </button>
        ) : null}
      </div>

      <div data-viewer-part className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2 pt-3">
        <p className="px-4 text-center t-body-sm font-semibold">
          <span className="block truncate">{title}</span>
          {showZoomHint ? <span className="block font-normal text-ivory-muted lg:hidden">Double-tap or pinch to zoom</span> : null}
        </p>
        <div ref={thumbsRef} className="no-scrollbar relative mx-auto flex max-w-full gap-3 overflow-x-auto px-4 py-1">
          {photos.map((p, i) => (
            <button
              key={p.src}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Photo ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              className={`relative h-14 w-20 flex-none cursor-pointer overflow-hidden rounded-xl border-2 transition-opacity ${
                i === index ? "border-ivory opacity-100" : "border-transparent opacity-45 hover:opacity-80"
              }`}
            >
              <TripPhoto photo={p} sizes="80px" />
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
