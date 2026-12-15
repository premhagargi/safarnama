/**
 * One set of motion timings for scripted animation, matching the CSS tokens
 * in globals.css (--transition-duration-* and --ease-*). Seconds, for GSAP.
 *
 * quick: a tap or hover answering. base: something opening or moving into
 * place. slow: photos and words settling. scene: a page's opening moment.
 */
export const DURATION = { quick: 0.16, base: 0.28, slow: 0.7, scene: 1.1 } as const;

/** GSAP eases closest to the CSS curves: emphasis = expo-like settle, standard = calm out. */
export const EASE = { emphasis: "expo.out", standard: "power3.out", inOut: "power2.inOut" } as const;

/** Gap between items that arrive together (words, cards). */
export const STAGGER = { words: 0.045, items: 0.08 } as const;
