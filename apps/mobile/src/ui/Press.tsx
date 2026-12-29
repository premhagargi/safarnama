import type { ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { QUICK } from "~/theme/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** Down is near-instant, so a quick tap is seen before the finger lifts. Up takes its time. */
const DOWN = { duration: 60 };

/** Anything that can be tapped. It gives a little under the finger, and that is all the feedback an ordinary tap gets. */
export function Press({ children, style, give = 0.97, faded = false, ...rest }: Omit<PressableProps, "style" | "children"> & { children?: ReactNode; style?: StyleProp<ViewStyle>; give?: number; /** Can't be used right now, and looks it. */ faded?: boolean }) {
  const down = useSharedValue(0);
  const still = useReducedMotion();
  const moving = useAnimatedStyle(() => ({
    transform: [{ scale: still ? 1 : 1 - (1 - give) * down.get() }],
    opacity: (faded ? 0.45 : 1) * (still ? 1 - 0.25 * down.get() : 1),
  }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPressIn={(e) => {
        down.set(withTiming(1, DOWN));
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        down.set(withTiming(0, QUICK));
        rest.onPressOut?.(e);
      }}
      style={[style, moving]}
    >
      {children}
    </AnimatedPressable>
  );
}
