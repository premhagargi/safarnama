import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space } from "~/theme/tokens";
import { barShapeStore } from "./choice";

/** The pill floats: the page runs on above, below and beside it. */
export const PILL = 56;
/** The fixed bar's own height, above the phone's gesture strip. */
export const FIXED = 58;

/** How far the bar sits from the bottom edge. The fixed bar sits on it; the pill dips a little into the home bar's strip on iPhone, as the system's own does. */
export function useBarLift() {
  const { bottom } = useSafeAreaInsets();
  const shape = barShapeStore.useValue();
  if (shape === "fixed") return 0;
  return Platform.OS === "android" ? bottom + space.m : Math.max(bottom - space.m, space.l);
}

/** The whole height the bar takes from the bottom edge. */
export function useBarHeight() {
  const { bottom } = useSafeAreaInsets();
  const shape = barShapeStore.useValue();
  const lift = useBarLift();
  return shape === "fixed" ? FIXED + bottom : lift + PILL;
}

/** What a page on the bar leaves free at its end, so its last line clears the bar. */
export const useBarRoom = () => useBarHeight() + space.xl;
