import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { BASE } from "~/theme/motion";

/** 0 when closed, 1 when open, and smoothly between. Straight there for guests who asked for less motion. */
function useOpening(open: boolean) {
  const calm = useReducedMotion();
  const k = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    k.set(calm ? Number(open) : withTiming(Number(open), BASE));
  }, [open, calm, k]);
  return k;
}

/** What's inside slides open under what's above it. It is built the first time it opens, measured, then kept. */
export function Slide({ open, style, children }: { open: boolean; /** On what's inside, like the space under it. */ style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [built, setBuilt] = useState(open);
  if (open && !built) setBuilt(true);
  // Open from the start, it simply takes its place, until the first time it closes.
  const [resting, setResting] = useState(open);
  if (!open && resting) setResting(false);
  const k = useOpening(open);
  const inside = useSharedValue(0);
  const slide = useAnimatedStyle(() => ({ height: inside.get() * k.get(), opacity: k.get() }));
  return (
    <Animated.View style={[styles.clip, resting ? null : slide]} pointerEvents={open ? "auto" : "none"} accessibilityElementsHidden={!open} importantForAccessibility={open ? "auto" : "no-hide-descendants"}>
      {built ? (
        <View style={[resting ? null : styles.inside, style]} onLayout={(e) => inside.set(e.nativeEvent.layout.height)}>
          {children}
        </View>
      ) : null}
    </Animated.View>
  );
}

/** Turns with what it opens. */
export function Turn({ open, by = 180, children }: { open: boolean; by?: number; children: ReactNode }) {
  const k = useOpening(open);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${k.get() * by}deg` }] }));
  return <Animated.View style={turn}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  inside: { position: "absolute", left: 0, right: 0, top: 0 },
});
