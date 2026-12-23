"use client";

import { flushSync } from "react-dom";
import { moveInPlace, onScreen } from "@/lib/page-moves";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { PhotoStack, type PhotoStackHandle } from "@/components/media/PhotoStack";
import type { Photo } from "@/data/media";
import { TripPhoto } from "./TripPhoto";

const IN_VIEWER = "oxdPhotos";
const OPEN_PHOTOS = "oxd-open-trip-photos";
/** Sent when the viewer closes, with the photo it was on. */
export const PHOTOS_CLOSED = "oxd-trip-photos-closed";
/** Opens the full-screen viewer that lives with the photo strip, on this photo. */
export function openPhotos(src?: string, from?: HTMLElement | null) {
  window.dispatchEvent(new CustomEvent(OPEN_PHOTOS, { detail: { src, from } }));
}

const viewerPhoto = () => document.querySelector<HTMLElement>("dialog[open] [data-viewer-photo]");
/** Where this photo is on the page behind the viewer, if it is on screen. */
const pagePhoto = (src: string) => [...document.querySelectorAll<HTMLElement>(`[data-photo="${CSS.escape(src)}"]`)].find(onScreen) ?? null;

/** Wide screens: one row whose photos take different widths, so it reads as pictures and not as a grid. */
const WIDTHS: Record<number, string[]> = {
  1: ["lg:flex-[1]"],
  2: ["lg:flex-[1.5]", "lg:flex-[1]"],
  3: ["lg:flex-[1.55]", "lg:flex-[0.85]", "lg:flex-[1.1]"],
};

/**
 * The rest of the trip's photos, under the cover: big, swiped sideways on
 * phones, one uneven row on wide screens. Any of them, and the cover's own
 * photo button, opens the full-screen viewer. `photos[0]` is the cover.
 */
export function TripPhotos({ photos, title }: { photos: Photo[]; title: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const usable = useMemo(() => photos.filter((p) => !failed.includes(p.src)), [photos, failed]);
  // The viewer gets its own step in the browser's history, so the phone's Back closes it and not the page.
  const openAt = (i: number, from: HTMLElement | null) => {
    window.history.pushState({ ...window.history.state, [IN_VIEWER]: true }, "");
    // The photo grows from where it was tapped into the viewer.
    moveInPlace(from, () => flushSync(() => setOpen(i)), viewerPhoto);
  };
  const onFail = useCallback((src: string) => {
    setFailed((prev) => (prev.includes(src) ? prev : [...prev, src]));
  }, []);
  useEffect(() => {
    const show = (e: Event) => {
      const { src, from } = (e as CustomEvent<{ src?: string; from?: HTMLElement | null }>).detail ?? {};
      openAt(Math.max(0, usable.findIndex((p) => p.src === src)), from ?? null);
    };
    window.addEventListener(OPEN_PHOTOS, show);
    return () => window.removeEventListener(OPEN_PHOTOS, show);
  }, [usable]);

  const strip = usable.slice(1, 4);
  const widths = WIDTHS[strip.length] ?? [];

  return (
    <>
      {strip.length ? (
        <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 md:-mx-8 md:scroll-px-8 md:px-8 lg:mx-0 lg:gap-4 lg:overflow-visible lg:px-0">
          {strip.map((photo, i) => (
            <li key={photo.src} className={`w-[78%] flex-none snap-start md:w-[46%] lg:w-auto lg:min-w-0 ${widths[i]}`}>
              <button
                type="button"
                data-photo={photo.src}
                onClick={(e) => openAt(i + 1, e.currentTarget)}
                aria-label={`Open photo: ${photo.alt}`}
                className="photo-zoom relative block aspect-[4/3.6] w-full cursor-pointer overflow-hidden rounded-[28px] bg-paper-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink lg:aspect-auto lg:h-[400px]"
              >
                <TripPhoto photo={photo} sizes="(min-width: 1024px) 560px, 78vw" onFail={onFail} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {open !== null && usable.length > 0 ? (
        <Lightbox photos={usable} title={title} start={Math.min(open, usable.length - 1)} onClose={(at) => {
            setOpen(null);
            window.dispatchEvent(new CustomEvent(PHOTOS_CLOSED, { detail: { src: usable[at]?.src } }));
            if (window.history.state?.[IN_VIEWER]) window.history.back();
          }} />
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
  // Closing through the dialog (not by unmounting) returns focus to the opener.
  const close = () => {
    if (!dialogRef.current?.open) return;
    const src = photos[index].src;
    flushSync(resetZoom);
    moveInPlace(
      viewerPhoto(),
      () => {
        dialogRef.current?.close();
        window.dispatchEvent(new CustomEvent(PHOTOS_CLOSED, { detail: { src } }));
      },
      () => pagePhoto(src)
    );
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

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 py-4">
        <p className="px-4 text-center text-[0.9375rem] font-semibold">
          {title}
          <span className="block font-normal text-ivory-muted lg:hidden">Double-tap or pinch to zoom</span>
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
