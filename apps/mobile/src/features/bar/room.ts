import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space } from "~/theme/tokens";

/** The pill floats: the page runs on above, below and beside it. */
export const PILL = 56;

/** How far the pill sits from the bottom edge. On iPhone it dips a little into the home bar's strip, as the system's own does. */
export function useBarLift() {
  const { bottom } = useSafeAreaInsets();
  return Platform.OS === "android" ? bottom + space.m : Math.max(bottom - space.m, space.l);
}

/** What a page on the bar leaves free at its end, so its last line clears the pill. */
export const useBarRoom = () => useBarLift() + PILL + space.xl;
