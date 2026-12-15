"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A looping, silent, decorative video that behaves itself.
 *
 *  • preload="none" and no `src` until the element is within ~1 screen of the
 *    viewport, so no video downloads before it could be seen.
 *  • An IntersectionObserver plays it while visible and pauses it the moment
 *    it leaves, so off-screen video costs no decoding or battery.
 *  • muted + playsInline + loop, the combination every browser allows to autoplay.
 *  • Fades in over the still only once it is actually playing; if the file is
 *    missing, the codec is unsupported, or autoplay is blocked, it removes
 *    itself and the photograph underneath simply stays.
 *  • Sits under pointer events (`pointer-events: none`) so it can never
 *    interfere with scrolling or tapping the card it lives in.
 *  • Honours prefers-reduced-motion and the Save-Data header: neither loads video.
 */
export function HeroVideo({ src, poster, className = "" }: { src: string; poster?: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [armed, setArmed] = useState(false); // src assigned
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || failed) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduced || saveData) {
      setFailed(true);
      return;
    }

    // 1) Arm (assign src) when it is about a screen away.
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setArmed(true);
          near.disconnect();
        }
      },
      { rootMargin: "100% 0px" }
    );
    near.observe(el);

    // 2) Play only while genuinely visible.
    const vis = new IntersectionObserver(
      ([e]) => {
        if (!el.src && !el.currentSrc) return;
        if (e.isIntersecting) el.play().catch(() => setFailed(true));
        else el.pause();
      },
      { threshold: 0.25 }
    );
    vis.observe(el);

    return () => {
      near.disconnect();
      vis.disconnect();
    };
  }, [failed]);

  if (failed) return null;

  return (
    <video
      ref={ref}
      className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-slow ${
        playing ? "opacity-100" : "opacity-0"
      } ${className}`}
      src={armed ? src : undefined}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      aria-hidden
      tabIndex={-1}
      onPlaying={() => setPlaying(true)}
      onError={() => setFailed(true)}
    />
  );
}
