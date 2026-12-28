/**
 * A photo growing out of the page into the full-screen viewer, and back.
 *
 * Everything that changes is a transform or an opacity on a layer of its own,
 * so the phone's graphics chip plays it even while the page is busy building
 * the viewer. The frame and the picture inside it scale against each other,
 * which reads as one frame opening up with the picture never stretching.
 */

const MS = 340;
const STEPS = 28;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const canFly = () =>
  typeof window !== "undefined" && typeof Element.prototype.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Quick off the mark, soft landing. */
const ease = (t: number) => 1 - Math.pow(1 - t, 3.4);
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Where a picture of this shape sits when it is shown whole inside a box. */
export function fitInside(box: Box, naturalWidth: number, naturalHeight: number): Box {
  const k = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * k;
  const height = naturalHeight * k;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}

/** Frames for the outer box and the picture inside, from `small` (cropped) to `full` (whole). */
function frames(small: Box, full: Box, reverse: boolean) {
  const cover = Math.max(small.width / full.width, small.height / full.height);
  const outer: Keyframe[] = [];
  const inner: Keyframe[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const p = reverse ? 1 - ease(t) : ease(t);
    const sx = mix(small.width, full.width, p) / full.width;
    const sy = mix(small.height, full.height, p) / full.height;
    const x = mix(small.left, full.left, p) - full.left;
    const y = mix(small.top, full.top, p) - full.top;
    const k = mix(cover, 1, p);
    outer.push({ transform: `translate3d(${x}px,${y}px,0) scale(${sx},${sy})` });
    inner.push({ transform: `scale(${k / sx},${k / sy})` });
  }
  return { outer, inner };
}

const twoFrames = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

export interface Flight {
  /** The first frames are on screen: heavy work from here on can't hold them up. */
  started: Promise<void>;
  finished: Promise<void>;
  remove: () => void;
}

/**
 * Sends the picture from one place to the other. `small` is the cropped photo
 * on the page, `full` the whole one in the viewer.
 */
export function flyPhoto({
  src,
  small,
  full,
  radius,
  opening,
  host,
  backdrop,
}: {
  src: string;
  small: Box;
  full: Box;
  /** The corner radius the photo has on the page. */
  radius: number;
  opening: boolean;
  host: HTMLElement;
  /** The dark behind the photo, faded on its own layer. */
  backdrop?: string;
}): Flight {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none;contain:strict;overflow:hidden";
  const timing = { duration: MS, easing: "linear", fill: "both" } as const;

  if (backdrop) {
    const dark = document.createElement("div");
    dark.style.cssText = `position:absolute;inset:0;will-change:opacity;background:${backdrop}`;
    layer.append(dark);
    dark.animate({ opacity: opening ? [0, 1] : [1, 0] }, { duration: MS * 0.8, easing: "ease-out", fill: "both" });
  }

  const frame = document.createElement("div");
  const sx = small.width / full.width;
  const sy = small.height / full.height;
  frame.style.cssText = `position:absolute;left:${full.left}px;top:${full.top}px;width:${full.width}px;height:${full.height}px;overflow:hidden;transform-origin:0 0;will-change:transform;border-radius:${radius / sx}px / ${radius / sy}px`;
  const img = document.createElement("img");
  img.alt = "";
  img.decoding = "sync";
  img.src = src;
  img.style.cssText = "display:block;width:100%;height:100%;max-width:none;object-fit:cover;will-change:transform";
  frame.append(img);
  layer.append(frame);
  host.append(layer);

  const { outer, inner } = frames(small, full, !opening);
  const moves = [frame.animate(outer, timing), img.animate(inner, timing)];
  return {
    started: twoFrames(),
    finished: Promise.all(moves.map((m) => m.finished)).then(
      () => undefined,
      () => undefined
    ),
    remove: () => layer.remove(),
  };
}
