"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Photo } from "@/data/media";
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

  const usable = photos.filter((p) => !failed.includes(p.src));
  const tiles = usable.slice(0, 4);
  const spans = LAYOUTS[tiles.length];

  return (
    <>
      {/* Mobile */}
      <div className="relative px-5 lg:hidden">
        <div
          className={`no-scrollbar flex snap-x snap-mandatory overflow-x-auto bg-paper-100 ${MOBILE_FRAME}`}
          onScroll={(e) => {
            const el = e.currentTarget;
            setSlide(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {usable.map((photo, i) => (
            <button
              key={photo.src}
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo ${i + 1} of ${usable.length}: ${photo.alt}`}
              className="relative h-full w-full flex-none snap-center cursor-pointer"
            >
              <TripPhoto photo={photo} priority={i === 0} sizes="(min-width: 1024px) 1px, 100vw" onFail={onFail} />
            </button>
          ))}
        </div>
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
        <div className="grid h-[440px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-[28px]">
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
        <Lightbox photos={usable} title={title} start={Math.min(open, usable.length - 1)} onClose={() => setOpen(null)} />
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
  onClose: () => void;
}) {
  const [index, setIndex] = useState(start);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const last = photos.length - 1;

  const step = useCallback((by: number) => setIndex((i) => Math.max(0, Math.min(last, i + by))), [last]);
  // Closing through the dialog (not by unmounting) returns focus to the opener.
  const close = () => dialogRef.current?.close();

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

  const arrow =
    "absolute top-1/2 z-10 grid h-14 w-14 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-night-line bg-night-900/70 text-ivory transition-colors hover:bg-night-800";

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={`${title} photos`}
      className="surface-night fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none grid-rows-[auto_minmax(0,1fr)_auto] border-0 p-0 open:grid"
    >
      <div className="flex items-center justify-between px-4 py-3 lg:px-6">
        <p className="tnum t-body-sm font-semibold" aria-live="polite">
          {index + 1} / {photos.length}
        </p>
        <button
          type="button"
          onClick={close}
          aria-label="Close photos"
          className="grid h-12 w-12 cursor-pointer place-items-center rounded-full border border-night-line transition-colors hover:bg-night-800"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div
        className="relative min-h-0"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
        }}
      >
        <TripPhoto
          key={photos[index].src}
          photo={photos[index]}
          priority
          sizes="100vw"
          className="absolute inset-0 h-full w-full object-contain px-2 lg:px-24"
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
