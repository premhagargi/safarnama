import { useWindowDimensions } from "react-native";

const SIDE = 22;

/**
 * The spacing of the sign-in card. The photo gets about three fifths of the
 * screen and the card about two, so the gaps give a little on a short phone
 * and open up a little on a tall one. Sizes of things to tap never change.
 */
export function useRhythm() {
  const { width, height } = useWindowDimensions();
  const fit = (least: number, most: number) => Math.round(least + (most - least) * Math.min(1, Math.max(0, (height - 620) / 230)));
  return {
    /** Card's edge to its first line. */
    top: fit(18, 28),
    /** Between groups: the words, the thing to fill in, what comes after. */
    group: fit(14, 22),
    /** Between two things that belong together. */
    pair: fit(10, 14),
    side: SIDE,
    /** The headline fills the card from edge to edge on one line, whatever the phone. */
    headline: Math.min(46, Math.floor((width - SIDE * 2) / 8.9)),
  };
}

/** Everything on the card that is tapped or typed in. */
export const TALL = 54;
