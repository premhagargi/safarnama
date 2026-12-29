/** The aeroplane window that opens into the app after signing in. */
import { createStore } from "~/lib/store";

export interface Opening {
  id: number;
  /** Runs once the screen is fully covered: change what's behind it here, unseen. */
  covered: () => void;
}

export const windowStore = createStore<Opening | null>(null);
let count = 0;

export const openWindow = (covered: () => void) => windowStore.set({ id: ++count, covered });

/** How long the cabin takes to cover the page. */
export const COVER = 130;
/** Then the window sits still for a beat, long enough to see it, before anything moves. */
export const STILL = 220;
/** From the first move, in ms: when we come out of the light on the other side, how long that takes, and when it is all put away. */
export const LAND = { at: 822, takes: 450, gone: 1340 } as const;
/** How long to wait for the pictures before going to the app without them. They are normally open already. */
export const PATIENCE = 500;
/** With less motion the open window only fades in, holds still, and fades away. */
export const HOLD = 700;

/**
 * Distances in window widths, measured as the pictures were made: the eye
 * starts 4 from the wall. Going forward makes near things grow faster than far
 * ones, and that difference is what reads as depth.
 */
export const EYE = 4;
/** Forward to just short of the wall, so nothing ever turns inside out. */
export const TRAVEL = 3.76;
export const DEPTH = { wall: 0, reveal: 0.2, shade: 0.4, glass: 0.46, wisp: 1.4, wing: 7, sky: 60 } as const;

/** How much bigger something looks, `depth` behind the wall, once we've gone `z` forward. */
export const nearer = (depth: number, z: number) => {
  "worklet";
  return (EYE + depth) / Math.max(0.05, EYE + depth - z);
};
