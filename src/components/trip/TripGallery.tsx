"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { PhotoStack, type PhotoStackHandle } from "@/components/media/PhotoStack";
import type { Photo } from "@/data/media";
import { gsap } from "@/lib/gsap";
import { TripPhoto } from "./TripPhoto";

/** Tile spans on the 4 × 2 desktop grid, keyed by how many photos are shown. */
const LAYOUTS: Record<number, string[]> = {
  1: ["col-span-4 row-span-2"],
  2: ["col-span-2 row-span-2", "col-span-2 row-span-2"],
  3: ["col-span-2 row-span-2", "col-span-2", "col-span-2"],
  4: ["col-span-2 row-span-2", "col-span-1", "col-span-1", "col-span-2"],
};

const MOBILE_FRAME = "h-[min(88vw,420px)] rounded-3xl";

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
  }, [mobileRef, gridRef]);
}

/**
 * Desktop: one large photo, two small, one wide, with "Show all".
 * Mobile: an inset swipeable photo with a counter. Both open the full-screen viewer.
 */
export function TripGallery({
  photos,
  title,
  mobileControls,
}: {
  photos: Photo[];
  title: string;
  /** Back / save / share, floated over the photo below lg. */
  mobileControls?: React.ReactNode;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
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

  return (
    <>
      {/* Mobile */}
      <div ref={mobileRef} className="relative origin-top px-5 lg:hidden">
        <PhotoStack
          count={usable.length}
          index={Math.min(slide, Math.max(0, usable.length - 1))}
          onIndexChange={setSlide}
          label={`${title} photos`}
          onTap={(i) => setOpen(i)}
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
        {mobileControls ? (
          <div className="pointer-events-none absolute inset-x-8 top-3 flex items-center justify-between [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
            {mobileControls}
          </div>
        ) : null}
        {usable.length > 1 ? (
          <button
            type="button"
            onClick={() => setOpen(slide)}
            className="tnum absolute bottom-3 right-8 cursor-pointer rounded-full bg-night-900/75 px-3.5 py-2 t-body-sm font-semibold text-ivory backdrop-blur-xs"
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
                  onClick={() => setOpen(i)}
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
            onClick={() => setOpen(0)}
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
          start={Math.min(open, usable.length - 1)}
          onClose={(last) => {
            // The photo on the page follows the one you closed full screen on.
            setSlide(last);
            setOpen(null);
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
  onClose,
}: {
  photos: Photo[];
  title: string;
  start: number;
  onClose: (index: number) => void;
}) {
  const [index, setIndex] = useState(start);
  const [prevIndex, setPrevIndex] = useState(start);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const [isInteracting, setIsInteracting] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<PhotoStackHandle>(null);
  const touchX = useRef<number | null>(null);
  const pinchRef = useRef<{ dist: number; startScale: number } | null>(null);
  const panTouchRef = useRef<{ x: number; y: number; startPanX: number; startPanY: number } | null>(null);
  const lastTouchTimeRef = useRef<number>(0);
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
  // Closing through the dialog (not by unmounting) returns focus to the opener.
  const close = () => {
    resetZoom();
    dialogRef.current?.close();
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.documentElement.classList.add("lock-scroll");
    return () => document.documentElement.classList.remove("lock-scroll");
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
    if (Date.now() - lastTouchTimeRef.current < 400) return;

    if (scale > 1) {
      resetZoom();
      return;
    }

    const rect = stageRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      setOrigin({ x: xPct, y: yPct });
    } else {
      setOrigin({ x: 50, y: 50 });
    }
    setPan({ x: 0, y: 0 });
    setScale(2.2);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    lastTouchTimeRef.current = Date.now();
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
    lastTouchTimeRef.current = Date.now();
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
    lastTouchTimeRef.current = Date.now();
    if (e.touches.length < 2) {
      pinchRef.current = null;
    }
    if (e.touches.length === 0) {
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
      onClose={() => {
        resetZoom();
        onClose(index);
      }}
      aria-label={`${title} photos`}
      className="surface-night fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none grid-rows-[auto_minmax(0,1fr)_auto] border-0 p-0 open:grid"
    >
      <div className="flex items-center justify-between px-4 py-3 lg:px-6">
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
              <TripPhoto
                photo={photos[i]}
                eager
                sizes="100vw"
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

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 py-4">
        <p className="px-4 text-center t-body-sm font-semibold">{title}</p>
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
