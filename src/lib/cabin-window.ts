/**
 * The aeroplane window between the right sign-in code and the page, as in the
 * phone app: the shade goes up and we go through the window. Flat pictures,
 * rendered once in 3D, each at its own distance, sized by one eye moving
 * forward. It lives outside React because the sign-in that starts it is taken
 * down while it plays. Load it with `import()`; nothing needs it before that.
 *
 * It has to stay smooth on an ordinary Android phone while the page behind it
 * changes to signed in. So nothing is worked out while it moves: every step is
 * worked out before it starts and handed to the browser as plain moves and
 * fades, which run apart from the page's own work. The pictures are drawn and
 * on the screen, unseen, while the code's boxes are still turning green.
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

/** What one part looks like at one moment. Left out, it is where it started and fully there. */
interface Look {
  /** Times its size at the start. */
  scale?: number;
  x?: number;
  y?: number;
  opacity?: number;
}
interface Moment {
  /** 0 to 1: the wall fading in over the page, then all that's seen in and through its window. */
  wall: number;
  rest: number;
  /** 0 to 1: the eye moving forward, the shade going up, and coming out on the other side. */
  on: number;
  up: number;
  landed: number;
  /** 0 to 1 over the whole move. */
  gone: number;
}
interface Part {
  el: HTMLElement;
  at: (m: Moment) => Look;
  /** Comes in first, so nothing behind it shows through while it does. */
  first: boolean;
}
interface Stage {
  root: HTMLElement;
  width: number;
  height: number;
  parts: Part[];
}

/** The longest one step of the move lasts, in ms. Between steps the browser fills in evenly. */
const STEP = 1000 / 60;
const WHOLE = COVER + STILL + LAND.gone;
/** Too faint to see, but drawn. */
const FAINT = 0.0045;
/** A phone that can't draw this many ms apart while it waits goes straight to the page. */
const TOO_SLOW = 80;

/** The pictures at their own size, already open, so the phone has nothing left to unpack once they move. */
function canvasOf(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext("2d")?.drawImage(img, 0, 0);
  return c;
}

function build(pictures: Record<Art, HTMLImageElement>): Stage {
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  // The tall height, so the browser's own bar can slide away without baring the page below.
  root.style.cssText = "position:fixed;left:0;right:0;top:0;height:100vh;height:100lvh;z-index:1000;overflow:hidden;contain:strict;pointer-events:none";
  document.body.append(root);
  const W = root.clientWidth;
  const H = root.clientHeight;
  const broad = isWide();
  const u = Math.round(broad ? Math.max(H * 0.324, W / 8.3) : Math.max(Math.min(W * 0.56, H * 0.31), W / 2.46, (H * 0.55) / 2.17));
  const cy = Math.round(H * (broad ? 0.47 : 0.45));
  // Behind a wide wall the outside has to fill the whole screen by the time we're through.
  const out = (Math.max(W, (H * 16) / 9) * 1.2) / u;
  const sizes: Record<"sky" | "wing" | "wisp" | "wall", [number, number]> = broad
    ? { sky: [out, (out * 9) / 16], wing: [out, (out * 9) / 16], wisp: [out, (out * 9) / 16], wall: [8.4, 3.4] }
    : { sky: [2.62, 4.86], wing: [2.5, 4.63], wisp: [2.5, 4.6], wall: [2.5, 4.4] };

  const parts: Part[] = [];
  const add = (el: HTMLElement, at: Part["at"], first = false) => {
    el.style.willChange = "transform,opacity";
    root.append(el);
    parts.push({ el, at, first });
  };
  /** A picture `w` by `h` windows big, centred on the window. */
  const picture = (name: Art, [w, h]: readonly [number, number], at: Part["at"], first = false) => {
    const el = canvasOf(pictures[name]);
    el.style.cssText = `position:absolute;left:${W / 2 - (w * u) / 2}px;top:${cy - (h * u) / 2}px;width:${w * u}px;height:${h * u}px;max-width:none`;
    add(el, at, first);
  };
  const near = (m: Moment, depth: number) => nearer(depth, m.on * TRAVEL);
  const day = (m: Moment) => between(m.up, 0.05, 0.95);
  /** The cabin is past us by then. */
  const cabin = (m: Moment) => 1 - between(near(m, 0), 4.6, 6.4);
  const outside = (m: Moment) => 1 - between(m.landed, 0, 0.45);

  // A plain floor under it all, so the phone needn't draw the page and the drawer it can't show.
  const floor = document.createElement("div");
  floor.style.cssText = "position:absolute;inset:0;background:#9b9592";
  add(floor, (m) => ({ opacity: m.landed > 0 ? 0 : 1 }), true);

  picture("sky", sizes.sky, (m) => {
    const scale = near(m, 60);
    return { scale, x: -m.gone * u * 0.05 * scale, opacity: outside(m) };
  });
  picture("wing", sizes.wing, (m) => ({ scale: near(m, 7), opacity: outside(m) }));
  picture("wisp", sizes.wisp, (m) => {
    const scale = near(m, 1.4);
    return { scale, y: (1 - m.on) * u * 0.5 * scale, opacity: between(near(m, 0), 1.2, 2.6) * outside(m) };
  });
  picture("glass", [1, 1.42], (m) => ({ scale: near(m, 0.46), opacity: day(m) * (1 - between(near(m, 0), 2.2, 4)) }));
  picture("shade", [1.1, 1.6], (m) => {
    const scale = near(m, 0.4);
    return { scale, y: -(m.up * UP + m.on * 0.26) * u * scale, opacity: cabin(m) };
  });
  // The dim ones go once the lit ones cover them, so there is less to draw.
  const dim = (m: Moment) => (day(m) >= 1 ? 0 : 1);
  picture("reveal", [1.5, 1.9], (m) => ({ scale: near(m, 0.2), opacity: dim(m) }));
  picture("revealLit", [1.5, 1.9], (m) => ({ scale: near(m, 0.2), opacity: day(m) * cabin(m) }));
  picture("wall", sizes.wall, (m) => ({ scale: near(m, 0), opacity: dim(m) }), true);
  picture("wallLit", sizes.wall, (m) => ({ scale: near(m, 0), opacity: day(m) * cabin(m) }));
  picture("wallSoft", sizes.wall, (m) => ({ scale: near(m, 0), opacity: between(near(m, 0), 1.35, 2.3) * cabin(m) }));

  const words = document.createElement("p");
  const down = 1.3 * u;
  words.textContent = "You’re signed in";
  words.style.cssText = `position:absolute;left:0;right:0;top:${cy - 16}px;height:32px;margin:0;text-align:center;color:#fff;font-weight:600;font-size:${broad ? 22 : 20}px;line-height:32px`;
  add(words, (m) => ({ scale: near(m, 0), y: down * near(m, 0), opacity: cabin(m) }));

  picture("glow", [3.4, 3.4], (m) => {
    const opening = near(m, 0.2);
    // Light spills round the opening as the shade lifts, then fills the view as we go through.
    return {
      scale: (1 + between(opening, 1, 6) * 2.4) * (broad ? Math.max(1, W / (u * 6)) : 1),
      opacity: (0.2 * day(m) + 0.8 * between(opening, 2.2, 5)) * (1 - between(m.landed, 0.3, 1)),
    };
  });
  return { root, width: W, height: H, parts };
}

const css = ({ scale = 1, x = 0, y = 0, opacity = 1 }: Look) => ({ transform: `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(4)})`, opacity: +opacity.toFixed(4) });

/**
 * How a part looks all the way through. Until its own time it is there but too
 * faint to see: a phone gets a picture ready the first time it shows, and that
 * takes long enough to notice in the middle of a move.
 */
function looks({ at, first: early }: Part, all: Moment[]): Look[] {
  const seen = all.map((m) => {
    const look = at(m);
    return { ...look, opacity: (look.opacity ?? 1) * (early ? m.wall : m.rest) };
  });
  const first = seen.findIndex((l) => l.opacity > FAINT);
  return seen.map((l, i) => (i < first ? { ...l, opacity: FAINT } : l));
}

/** Every moment of the move, one after another. */
function moments(): Moment[] {
  const lean = spring(FORWARD, true);
  const lift = spring(SHADE, false);
  const n = Math.ceil(WHOLE / STEP);
  return Array.from({ length: n + 1 }, (_, i) => {
    const now = (i / n) * WHOLE;
    const t = Math.max(0, now - COVER - STILL);
    return { wall: between(now, 0, COVER * 0.6), rest: between(now, COVER * 0.6, COVER), on: lean(t), up: lift(t), landed: 1 - (1 - between(t, LAND.at, LAND.at + LAND.takes)) ** 2, gone: between(t, 0, LAND.gone) };
  });
}

let staged: { stage: Stage; pace: () => number; forget: number } | null = null;
function clear() {
  if (!staged) return;
  clearTimeout(staged.forget);
  staged.pace();
  staged.stage.root.remove();
  staged = null;
}

/** Times how far apart the phone draws. Call what it returns for the usual gap, in ms, which also stops it. */
function timing() {
  const gaps: number[] = [];
  let last = 0;
  let id = requestAnimationFrame(function tick(now) {
    if (last) gaps.push(now - last);
    last = now;
    id = requestAnimationFrame(tick);
  });
  return () => {
    cancelAnimationFrame(id);
    return gaps.length < 6 ? 0 : [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
  };
}

/**
 * Puts the window on the screen, unseen, while the guest is still looking at the
 * green boxes, so it is drawn and waiting. Taken away again if it isn't used.
 */
export async function setWindow() {
  if (wantsCalm() || document.hidden || staged) return;
  const pictures = await Promise.resolve(readyWindow()).catch(() => null);
  if (!pictures || staged) return;
  const stage = build(pictures);
  // Held part way through, where every part is resized and see-through, so that kind of drawing has been done once too.
  for (const { el, at } of stage.parts) Object.assign(el.style, css({ ...at({ wall: 1, rest: 1, on: 0.03, up: 0.5, landed: 0, gone: 0.1 }), opacity: FAINT }));
  staged = { stage, pace: timing(), forget: window.setTimeout(clear, 4000) };
}

/**
 * Plays the window. `covered` runs once the page can't be seen: change it then.
 * Answers false, without calling it, when there is no window to show.
 */
export async function throughTheWindow(covered: () => void): Promise<boolean> {
  if (wantsCalm() || document.hidden) return clear(), false;
  // The screen turned since it was set up, so it is set up again.
  if (staged && staged.stage.root.clientWidth !== staged.stage.width) clear();
  if (!staged) {
    await Promise.race([setWindow(), new Promise((r) => setTimeout(r, PATIENCE))]);
    // A moment to be drawn before it moves.
    await new Promise((r) => setTimeout(r, 120));
  }
  if (!staged) return false;
  clearTimeout(staged.forget);
  const { stage, pace } = staged;
  if (pace() > TOO_SLOW) return clear(), false;
  staged = null;

  const { root, parts } = stage;
  const all = moments();
  const clock = { duration: WHOLE, easing: "linear", fill: "both" } as const;
  const moves = parts.map((part) => part.el.animate(looks(part, all).map(css), clock));
  root.style.pointerEvents = "auto";

  // Said on its own, because the window itself is only a picture.
  const said = document.createElement("div");
  said.setAttribute("role", "status");
  said.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
  document.body.append(said);
  said.textContent = "You’re signed in";

  return new Promise((resolve) => {
    // Clocks, not the moves' own ends, so a tab nobody is looking at still lets the guest in.
    setTimeout(covered, COVER + 20);
    setTimeout(() => {
      moves.forEach((m) => m.cancel());
      root.remove();
      said.remove();
      resolve(true);
    }, WHOLE);
  });
}
