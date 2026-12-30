/**
 * The scroll effects, set up once the page has answered to the guest.
 *
 * GSAP and the scenes built with it are extras on a page that already reads
 * and works. Loading them with the page held up the first taps on a phone, so
 * they come after it: when the page is quiet, or on the first scroll. Each
 * scene is then set up on its own, with room for a tap in between.
 */
type Gsap = typeof import("@/lib/gsap");
type Setup = (g: Gsap) => (() => void) | void;

/** How long the page may go on being busy before the effects come anyway, in ms. */
const PATIENCE = 2500;
/** Longest run of set-up work without a pause, in ms. */
const TURN = 8;

let loaded: Gsap | null = null;
let loading: Promise<void> | null = null;
const queue: (() => void)[] = [];
let running = false;

function run() {
  running = true;
  const from = performance.now();
  while (queue.length > 0) {
    // One scene that can't be set up doesn't take the others with it.
    try {
      queue.shift()?.();
    } catch (e) {
      reportError(e);
    }
    if (queue.length > 0 && performance.now() - from > TURN) return void setTimeout(run, 0);
  }
  running = false;
}

function quiet(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("scroll", done);
      resolve();
    };
    window.addEventListener("scroll", done, { passive: true, once: true });
    const wait = () => ("requestIdleCallback" in window ? window.requestIdleCallback(done, { timeout: PATIENCE }) : setTimeout(done, 1200));
    if (document.readyState === "complete") wait();
    else window.addEventListener("load", wait, { once: true });
  });
}

/** For an effect: runs `setup` once the animation library is here. Returns the effect's clean-up. */
export function withGsap(setup: Setup): () => void {
  let off = false;
  let undo: (() => void) | void;
  const start = () => {
    if (!off && loaded) undo = setup(loaded);
  };
  if (loaded && !running) start();
  else {
    queue.push(start);
    if (!loaded)
      loading ??= quiet()
        .then(() => import("@/lib/gsap"))
        .then((g) => {
          loaded = g;
          run();
        })
        // Without it the page simply doesn't move. The next page tries again.
        .catch(() => {
          loading = null;
          queue.length = 0;
        });
  }
  return () => {
    off = true;
    undo?.();
  };
}
