import type { WithSpringConfig, WithTimingConfig } from "react-native-reanimated";
import { Easing } from "react-native-reanimated";

/** Things that move between screens. Critically damped: they arrive, they never bounce. */
export const TRAVEL: WithSpringConfig = { mass: 1, stiffness: 185, damping: 27.4, overshootClamping: true };
/** The way back is a touch quicker, because the guest already knows where it goes. */
export const RETURN: WithSpringConfig = { mass: 1, stiffness: 250, damping: 32, overshootClamping: true };
export const SHEET: WithSpringConfig = { mass: 1, stiffness: 300, damping: 35, overshootClamping: true };

/** A tap answering. */
export const QUICK: WithTimingConfig = { duration: 160, easing: Easing.bezier(0.2, 0, 0, 1) };
/** Something opening or closing in place. */
export const BASE: WithTimingConfig = { duration: 280, easing: Easing.bezier(0.2, 0, 0, 1) };
/** What takes the place of movement when the phone asks for less of it. */
export const FADE: WithTimingConfig = { duration: 180, easing: Easing.linear };
