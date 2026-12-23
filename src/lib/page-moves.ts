import { PHOTO_ATTR } from "./photo-boot";

/**
 * What two screens share stays on screen and travels to its new place, and only
 * what is new comes in. Built on the browser's own view transitions; a browser
 * without them, or a visitor who asked for less motion, just gets the page.
 *
 * Mark an element with `data-move="photo:singapore-..."`: a part, then the key of
 * the thing it shows. The key is the last piece of that thing's address, so a
 * link and the page it opens agree on it without knowing about each other.
 */
const PARTS = ["photo", "name", "price", "dates"] as const;

export const canMove = () => typeof document !== "undefined" && "startViewTransition" in document && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const moveKey = (path: string) => decodeURIComponent(path.replace(/[?#].*$/, "").split("/").filter(Boolean).at(-1) ?? "");

export const onScreen = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
};

/** The elements on screen that show this thing, one for each part, nearest the tapped card first. */
export function findShared(key: string, near?: Element | null): HTMLElement[] {
  if (!key) return [];
  const card = near?.closest("li, article");
  return PARTS.flatMap((part) => {
    const selector = `[data-move="${part}:${CSS.escape(key)}"]`;
    const hit = [...(card?.querySelectorAll<HTMLElement>(selector) ?? []), ...document.querySelectorAll<HTMLElement>(selector)].find(onScreen);
    return hit ? [hit] : [];
  });
}

/** The file on show inside an element, for standing in on the next page. */
export const shownPhoto = (el?: Element) => {
  const img = el?.querySelector<HTMLImageElement>("img");
  return img?.complete && img.naturalWidth > 0 ? img.currentSrc : "";
};

/** Waits for the photos in these elements, but only a moment: a slow one arrives when it arrives. */
export function photosReady(elements: HTMLElement[], ms: number): Promise<unknown> {
  const photos = elements.flatMap((el) => [...el.querySelectorAll("img")]).filter((img) => onScreen(img));
  const ready = photos.map((img) => img.decode().then(() => img.setAttribute(PHOTO_ATTR, ""), () => undefined));
  return Promise.race([Promise.all(ready), new Promise((resolve) => setTimeout(resolve, ms))]);
}

/** Names the elements for the browser, and returns how to take the names off again. */
export function nameShared(elements: HTMLElement[]): () => void {
  for (const el of elements) el.style.viewTransitionName = `move-${el.dataset.move?.split(":")[0]}`;
  return () => {
    for (const el of elements) el.style.viewTransitionName = "";
  };
}

/** Changes something on the same page with a photo travelling between its two places. */
export function moveInPlace(from: HTMLElement | null, change: () => void, to: () => HTMLElement | null) {
  if (!canMove() || !from) return change();
  from.style.viewTransitionName = "move-photo";
  const vt = document.startViewTransition(() => {
    from.style.viewTransitionName = "";
    change();
    const target = to();
    if (target) target.style.viewTransitionName = "move-photo";
  });
  const done = () => {
    const target = to();
    if (target) target.style.viewTransitionName = "";
  };
  vt.finished.then(done, done);
  vt.ready.catch(() => {});
}
