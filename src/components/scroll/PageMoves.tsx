"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { canMove, findShared, moveKey, nameShared, photosReady, shownPhoto } from "@/lib/page-moves";

/** Never hold a screen for longer than this: a slower page simply opens the normal way. */
const PATIENCE_MS = 450;
/** A photo already in the cache decodes well within this; a new one is not worth waiting for. */
const PHOTO_WAIT_MS = 120;
const SCROLLS = "oxd:scroll";
/** For each page opened here, the page it was opened from. */
const OPENED_FROM = "oxd:from";

const readKept = <T,>(name: string): Record<string, T> => {
  try {
    return JSON.parse(sessionStorage.getItem(name) ?? "{}");
  } catch {
    return {};
  }
};
const keep = (name: string, key: string, value: unknown) => {
  const all = readKept(name);
  delete all[key];
  try {
    sessionStorage.setItem(name, JSON.stringify(Object.fromEntries(Object.entries({ ...all, [key]: value }).slice(-40))));
  } catch {
    /* private mode: pages just start at the top */
  }
};
const readScrolls = () => readKept<number>(SCROLLS);

/**
 * Opening a trip, and going back from it: the photo, name and price both
 * screens share travel to their new spots. Going back lands on the same card
 * at the same scroll position. Also decides where every new page starts.
 */
export function PageMoves() {
  const router = useRouter();
  const pathname = usePathname();
  /** The address and scroll position on screen now; `popstate` only tells us the new one. */
  const here = useRef({ href: "", y: 0 });
  const target = useRef<number | null>(null);
  const arrived = useRef<(() => void) | null>(null);
  const first = useRef(true);

  // A new page is in place: start it where it should start, before it is painted.
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      const kind = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
      const saved = readScrolls()[location.pathname + location.search];
      if (!location.hash && saved && (kind === "reload" || kind === "back_forward")) window.scrollTo({ top: saved, behavior: "instant" });
    } else if (!location.hash || target.current !== null) {
      window.scrollTo({ top: target.current ?? 0, behavior: "instant" });
    }
    target.current = null;
    delete document.documentElement.dataset.arrived;
    here.current = { href: location.href, y: window.scrollY };
    arrived.current?.();
    arrived.current = null;
  }, [pathname]);

  useEffect(() => {
    const before = history.scrollRestoration;
    history.scrollRestoration = "manual";

    const leave = () => {
      const url = new URL(here.current.href || location.href);
      keep(SCROLLS, url.pathname + url.search, Math.round(here.current.y));
    };

    const move = (key: string, near: Element | null, go: () => void) => {
      const from = findShared(key, near);
      if (!canMove() || from.length === 0) return go();
      const root = document.documentElement;
      const small = shownPhoto(from.find((el) => el.dataset.move?.startsWith("photo:")));
      if (small) root.style.setProperty("--moved-photo", `url("${small}")`);
      else root.style.removeProperty("--moved-photo");
      root.dataset.pageMove = "";
      const clearOld = nameShared(from);
      let clearNew = () => {};
      const vt = document.startViewTransition(async () => {
        const there = new Promise<boolean>((resolve) => {
          arrived.current = () => resolve(true);
          setTimeout(() => resolve(false), PATIENCE_MS);
        });
        go();
        const ok = await there;
        clearOld();
        if (!ok) return;
        const to = findShared(key);
        clearNew = nameShared(to);
        root.dataset.moving = root.dataset.arrived = "";
        await photosReady(to, PHOTO_WAIT_MS);
      });
      const done = () => {
        clearNew();
        delete root.dataset.moving;
        delete root.dataset.pageMove;
      };
      vt.finished.then(done, done);
      vt.ready.catch(() => {});
    };

    const onScroll = () => {
      // A page still on its way out keeps its own position.
      if (!arrived.current) here.current = { href: location.href, y: window.scrollY };
    };

    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      here.current = { href: location.href, y: window.scrollY };
      leave();
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download") || a.origin !== location.origin || a.pathname === location.pathname) return;
      // "Back" on the page goes back in the history when they came from a list, so it lands on the same card.
      const cameFrom = readKept<string>(OPENED_FROM)[location.pathname];
      if (a.dataset.back !== undefined && cameFrom && !cameFrom.startsWith("/book/")) {
        e.preventDefault();
        router.back();
        return;
      }
      const key = moveKey(a.pathname);
      const leaving = moveKey(location.pathname);
      const shared = findShared(key, a).length ? key : findShared(leaving).length ? leaving : "";
      keep(OPENED_FROM, a.pathname, location.pathname);
      if (!shared || !canMove()) return;
      e.preventDefault();
      move(shared, a, () => router.push(a.pathname + a.search + a.hash));
    };

    const onPop = (e: PopStateEvent) => {
      if (!e.isTrusted) return;
      const old = new URL(here.current.href || location.href);
      if (old.pathname === location.pathname) return;
      leave();
      target.current = readScrolls()[location.pathname + location.search] ?? 0;
      // A phone that already animated its own back swipe gets no second animation.
      const swiped = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition;
      const key = [moveKey(old.pathname), moveKey(location.pathname)].find((k) => findShared(k).length);
      if (swiped || !key || !canMove()) return;
      // Hold the router's own handling until the old screen has been photographed, then hand it the event.
      e.stopImmediatePropagation();
      const state = e.state;
      move(key, null, () => window.dispatchEvent(new PopStateEvent("popstate", { state })));
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("click", onClick, { capture: true });
    window.addEventListener("popstate", onPop, { capture: true });
    window.addEventListener("pagehide", leave);
    return () => {
      history.scrollRestoration = before;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("popstate", onPop, { capture: true });
      window.removeEventListener("pagehide", leave);
    };
  }, [router]);

  return null;
}
