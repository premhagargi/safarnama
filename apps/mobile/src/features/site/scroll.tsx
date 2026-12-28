/** A page that knows how far it has scrolled, so its parts can answer to it. */
import { createContext, useContext, type ReactNode } from "react";
import { useWindowDimensions, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, Easing, type SharedValue } from "react-native-reanimated";

const Scroll = createContext<SharedValue<number> | null>(null);
export const ScrollProvider = Scroll.Provider;
export function useScroll(): SharedValue<number> {
  const s = useContext(Scroll);
  if (!s) throw new Error("useScroll needs a page around it");
  return s;
}

const RISE = { duration: 520, easing: Easing.bezier(0.2, 0.7, 0.2, 1) };

/**
 * A part of the page that rises into place the first time it is reached, once.
 * Only transforms and opacity, and nothing at all for guests who asked for less motion.
 * It has to sit straight inside the page, because its place is read from there.
 */
export function Rise({ children, style, onLayout }: { children: ReactNode; style?: StyleProp<ViewStyle>; onLayout?: (e: LayoutChangeEvent) => void }) {
  const scroll = useScroll();
  const { height } = useWindowDimensions();
  const calm = useReducedMotion();
  const top = useSharedValue(-1);
  const seen = useSharedValue(calm ? 1 : 0);
  useAnimatedReaction(
    () => top.get() >= 0 && scroll.get() + height * 0.9 > top.get(),
    (now, before) => {
      if (now && !before && seen.get() === 0) seen.set(withTiming(1, RISE));
    }
  );
  const moving = useAnimatedStyle(() => ({ opacity: seen.get(), transform: [{ translateY: (1 - seen.get()) * 26 }] }));
  return (
    <Animated.View
      onLayout={(e) => {
        top.set(e.nativeEvent.layout.y);
        onLayout?.(e);
      }}
      style={[style, moving]}
    >
      {children}
    </Animated.View>
  );
}
