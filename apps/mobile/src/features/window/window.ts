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
export const COVER = 170;
/** Then one clock, in ms: the shade goes up, and we go through the window. */
export const TIMES = { shadeTo: 520, goFrom: 540, end: 1100 } as const;
/** With less motion the open window only fades in, holds still, and fades away. */
export const HOLD = 700;
