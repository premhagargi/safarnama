import { useEffect, useRef, type ReactNode } from "react";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

/** A small swell when something turns on, so the eye catches that the tap took. Turning off is quiet. */
export function Pop({ on, children }: { on: boolean; children: ReactNode }) {
  const calm = useReducedMotion();
  const size = useSharedValue(1);
  const before = useRef(on);
  useEffect(() => {
    if (on && !before.current && !calm) size.set(withSequence(withTiming(1.22, { duration: 110 }), withSpring(1, { mass: 1, stiffness: 340, damping: 16 })));
    before.current = on;
  }, [on, calm, size]);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: size.get() }] }));
  return <Animated.View style={swell}>{children}</Animated.View>;
}
