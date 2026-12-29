/**
 * The aeroplane window between the right sign-in code and the page, as in the
 * phone app: the shade goes up and we go through the window. Flat pictures,
 * rendered once in 3D, each at its own distance, sized by one eye moving
 * forward. It lives outside React because the sign-in that starts it is taken
 * down while it plays. Load it with `import()`; nothing needs it before that.
 */

/** How long the cabin takes to cover the page, then how long the window sits still, in ms. */
const COVER = 130;
const STILL = 240;
/** From the first move: when we come out of the light, how long that takes, and when it is all put away. */
const LAND = { at: 930, takes: 507, gone: 1515 };
/** How long to wait for pictures that aren't open yet, before going on without the window. */
const PATIENCE = 500;

/** Distances in window widths: the eye starts 4 from the wall and stops just short of it. */
const EYE = 4;
const TRAVEL = 3.76;
const UP = 1.11;
/** The same pace as the phone app's window. */
const FORWARD = { stiffness: 17.16, damping: 8.31 };
const SHADE = { stiffness: 112.4, damping: 11 };

const nearer = (depth: number, z: number) => (EYE + depth) / Math.max(0.05, EYE + depth - z);
const between = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));

const shared = { reveal: "reveal-dim", revealLit: "reveal-lit", shade: "shade", glass: "glass", glow: "glow", wisp: "wisp" };
const tall = { ...shared, wall: "wall-dim", wallLit: "wall-lit", wallSoft: "wall-soft", sky: "sky", wing: "wing" };
const wide = { ...shared, wall: "wide-wall-dim", wallLit: "wide-wall-lit", wallSoft: "wide-wall-soft", sky: "wide-sky", wing: "wide-wing" };
type Art = keyof typeof tall;

const isWide = () => window.innerWidth / window.innerHeight > 0.72;
const wantsCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let opened: { wide: boolean; pictures: Promise<Record<Art, HTMLImageElement>> } | null = null;

/** Opens the pictures while the guest is finding their code, so none of them pops in late. */
export function readyWindow() {
  const w = isWide();
  if (wantsCalm() || opened?.wide === w) return opened?.pictures;
  const pictures = Promise.all(
    Object.entries(w ? wide : tall).map(async ([name, file]) => {
      const img = new Image();
      img.src = `/media/window/${file}.webp`;
      await img.decode();
      return [name, img] as const;
    }),
  ).then((all) => Object.fromEntries(all) as Record<Art, HTMLImageElement>);
  opened = { wide: w, pictures };
  // Tried again next time if one didn't load.
  pictures.catch(() => (opened = null));
  return pictures;
}

/** A spring that starts from rest at 0 and heads for 1. */
function spring({ stiffness, damping }: { stiffness: number; damping: number }, clamp: boolean) {
  let x = 0;
  let v = 0;
  let at = 0;
  return (ms: number) => {
    for (; at < ms; at++) {
      v += (stiffness * (1 - x) - damping * v) / 1000;
      x += v / 1000;
      if (clamp && x > 1) x = 1;
    }
    return x;
  };
}

/**
 * Plays the window. `covered` runs once the page can't be seen: change it then.
 * Answers false, without calling it, when there is no window to show.
 */
export async function throughTheWindow(covered: () => void): Promise<boolean> {
  if (wantsCalm() || document.hidden) return false;
  const pictures = await Promise.race([Promise.resolve(readyWindow()).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), PATIENCE))]);
  if (!pictures) return false;

  const W = window.innerWidth;
  const H = window.innerHeight;
  const broad = isWide();
  const u = Math.round(broad ? Math.max(H * 0.324, W / 8.3) : Math.max(Math.min(W * 0.56, H * 0.31), W / 2.46, (H * 0.55) / 2.17));
  const cy = Math.round(H * (broad ? 0.47 : 0.45));
  // Behind a wide wall the outside has to fill the whole screen by the time we're through.
  const out = (Math.max(W, (H * 16) / 9) * 1.2) / u;
  const sizes: Record<"sky" | "wing" | "wisp" | "wall", [number, number]> = broad
    ? { sky: [out, (out * 9) / 16], wing: [out, (out * 9) / 16], wisp: [out, (out * 9) / 16], wall: [8.4, 3.4] }
    : { sky: [2.62, 4.86], wing: [2.5, 4.63], wisp: [2.5, 4.6], wall: [2.5, 4.4] };

  const root = document.createElement("div");
  root.setAttribute("role", "status");
  root.style.cssText = "position:fixed;inset:0;z-index:1000;overflow:hidden;opacity:0;contain:strict";
  const group = (parent: HTMLElement) => {
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;inset:0;will-change:opacity";
    parent.append(el);
    return el;
  };
  const outside = group(root);
  const cabin = group(root);
  const layers: [HTMLElement, number][] = [];
  const layer = (parent: HTMLElement, [w, h]: readonly [number, number], depth: number) => {
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;left:${W / 2 - (w * u) / 2}px;top:${cy - (h * u) / 2}px;width:${w * u}px;height:${h * u}px;will-change:transform`;
    parent.append(el);
    layers.push([el, depth]);
    return el;
  };
  const picture = (parent: HTMLElement, name: Art) => {
    const el = pictures[name].cloneNode() as HTMLImageElement;
    el.alt = "";
    el.decoding = "sync";
    el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;max-width:none;will-change:transform,opacity";
    parent.append(el);
    return el;
  };

  const sky = picture(layer(outside, sizes.sky, 60), "sky");
  picture(layer(outside, sizes.wing, 7), "wing");
  const wisp = picture(layer(outside, sizes.wisp, 1.4), "wisp");
  const glass = picture(layer(cabin, [1, 1.42], 0.46), "glass");
  const shade = picture(layer(cabin, [1.1, 1.6], 0.4), "shade");
  const inner = layer(cabin, [1.5, 1.9], 0.2);
  picture(inner, "reveal");
  const innerLit = picture(inner, "revealLit");
  const wall = layer(cabin, sizes.wall, 0);
  picture(wall, "wall");
  const wallLit = picture(wall, "wallLit");
  const wallSoft = picture(wall, "wallSoft");
  const words = document.createElement("p");
  words.textContent = "You’re signed in";
  words.style.cssText = `position:absolute;left:0;right:0;top:${(sizes.wall[1] / 2 + 1.3) * u}px;margin:0;text-align:center;color:#fff;font-weight:600;font-size:${broad ? 22 : 20}px;line-height:1.3;transform:translateY(-50%)`;
  wall.append(words);
  const glow = picture(root, "glow");
  glow.style.cssText += `;inset:auto;left:${W / 2 - u * 1.7}px;top:${cy - u * 1.7}px;width:${u * 3.4}px;height:${u * 3.4}px`;

  const lean = spring(FORWARD, true);
  const lift = spring(SHADE, false);
  const draw = (ms: number) => {
    const t = Math.max(0, ms - COVER - STILL);
    const on = lean(t);
    const up = lift(t);
    const z = on * TRAVEL;
    const day = between(up, 0.05, 0.95);
    const near = nearer(0, z);
    const opening = nearer(0.2, z);
    const landed = 1 - (1 - between(t, LAND.at, LAND.at + LAND.takes)) ** 2;
    root.style.opacity = String(between(ms, 0, COVER));
    outside.style.opacity = String(1 - between(landed, 0, 0.45));
    cabin.style.opacity = String(1 - between(near, 4.6, 6.4));
    for (const [el, depth] of layers) el.style.transform = `scale(${nearer(depth, z)})`;
    sky.style.transform = `translateX(${-between(t, 0, LAND.gone) * u * 0.05}px)`;
    wisp.style.opacity = String(between(near, 1.2, 2.6));
    wisp.style.transform = `translateY(${(1 - on) * u * 0.5}px)`;
    glass.style.opacity = String(day * (1 - between(near, 2.2, 4)));
    shade.style.transform = `translateY(${-(up * UP + on * 0.26) * u}px)`;
    innerLit.style.opacity = wallLit.style.opacity = String(day);
    wallSoft.style.opacity = String(between(near, 1.35, 2.3));
    // Light spills round the opening as the shade lifts, then fills the view as we go through.
    glow.style.opacity = String((0.2 * day + 0.8 * between(opening, 2.2, 5)) * (1 - between(landed, 0.3, 1)));
    glow.style.transform = `scale(${(1 + between(opening, 1, 6) * 2.4) * (broad ? Math.max(1, W / (u * 6)) : 1)})`;
  };

  draw(0);
  document.body.append(root);
  return new Promise((resolve) => {
    let start = 0;
    let told = false;
    const tell = () => {
      if (told) return;
      told = true;
      covered();
    };
    const frame = (now: number) => {
      start ||= now;
      const ms = now - start;
      draw(ms);
      if (ms >= COVER + 20) tell();
      if (ms < COVER + STILL + LAND.gone && root.isConnected) requestAnimationFrame(frame);
      else done();
    };
    const done = () => {
      clearTimeout(late);
      tell();
      root.remove();
      resolve(true);
    };
    // Frames stop in a tab nobody is looking at; the guest still gets in.
    const late = setTimeout(done, COVER + STILL + LAND.gone + 1200);
    requestAnimationFrame(frame);
  });
}
