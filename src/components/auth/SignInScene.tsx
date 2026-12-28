"use client";

import { useEffect, useState } from "react";
import { CodeArt } from "./CodeArt";
import { PHOTOS, photoSet, photoUrl } from "./sign-in-photos";
import s from "./sign-in.module.css";

const STAYS = 4200;

/**
 * The picture side of signing in. Places fade one into the next; when the code
 * goes out, a drawing of it arriving comes up over them.
 */
export function SignInScene({ code, sentAt, wrong, resting }: { code: boolean; sentAt: number; wrong: boolean; /** Hold still while someone types. */ resting: boolean }) {
  // The drawing stays put while it goes back down, and isn't loaded before it's needed.
  const [drawn, setDrawn] = useState(code);
  if (code && !drawn) setDrawn(true);

  return (
    <div className={s.scene} data-code={code || undefined}>
      <Reel paused={code || resting} />
      <div className={s.art} data-up={code || undefined}>
        <div className={s.artIn}>{drawn ? <CodeArt key={sentAt} wrong={wrong} /> : null}</div>
      </div>
      <span className={s.logo} role="img" aria-label="One X Destiny">
        {/* eslint-disable @next/next/no-img-element */}
        <img src="/brand/logo-light.png" alt="" width={2000} height={750} data-off={code || undefined} />
        <img src="/brand/logo-dark.png" alt="" width={2000} height={750} data-off={!code || undefined} />
        {/* eslint-enable @next/next/no-img-element */}
      </span>
    </div>
  );
}

/** A photo only takes its turn once it has loaded, so there is never a blank or half-drawn one. */
function Reel({ paused }: { paused: boolean }) {
  const [{ at, under }, turn] = useState({ at: 0, under: -1 });
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(new Set());
  const next = (at + 1) % PHOTOS.length;

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const ready = PHOTOS.map((_, i) => (at + 1 + i) % PHOTOS.length).find((i) => i !== at && loaded.has(i));
      if (ready !== undefined) turn({ at: ready, under: at });
    }, STAYS);
    return () => window.clearInterval(timer);
  }, [at, paused, loaded]);

  return (
    <div className={s.reel} style={{ backgroundColor: PHOTOS[0].tone }} aria-hidden="true">
      {PHOTOS.map((p, i) =>
        i === at || i === under || (i === next && loaded.has(at)) || loaded.has(i) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.id}
            src={photoUrl(p.id, 828)}
            srcSet={photoSet(p.id)}
            sizes="(min-width: 640px) 440px, 100vw"
            alt=""
            draggable={false}
            data-turn={i === at && loaded.has(i) ? (under < 0 ? "first" : "now") : i === under ? "under" : undefined}
            style={{ objectPosition: p.at }}
            ref={(el) => {
              // Already in the cache: it can finish before React is listening.
              if (el?.complete && el.naturalWidth) setLoaded((had) => (had.has(i) ? had : new Set(had).add(i)));
            }}
            onLoad={() => setLoaded((had) => (had.has(i) ? had : new Set(had).add(i)))}
          />
        ) : null,
      )}
    </div>
  );
}
