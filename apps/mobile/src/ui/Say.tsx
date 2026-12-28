import { useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { BASE } from "~/theme/motion";
import { color } from "~/theme/tokens";
import { Txt } from "./Txt";

/**
 * A line that shows up only when there is something to say. Until then it takes
 * no room at all; then it opens and everything under it moves down with it.
 */
export function Say({ text, tone = "wrong", style }: { text?: string | null; tone?: "wrong" | "quiet"; style?: StyleProp<ViewStyle> }) {
  // The last words stay while the line closes, so it never closes empty.
  const [words, setWords] = useState(text ?? "");
  if (text && text !== words) setWords(text);
  const on = Boolean(text);
  const calm = useReducedMotion();
  const tall = useSharedValue(0);
  const k = useDerivedValue(() => (calm ? Number(on) : withTiming(Number(on), BASE)), [on, calm]);
  const room = useAnimatedStyle(() => ({ height: tall.get() * k.get(), opacity: k.get() }));
  return (
    <Animated.View style={[styles.clip, room]} accessibilityElementsHidden={!on} importantForAccessibility={on ? "auto" : "no-hide-descendants"}>
      <View style={[styles.line, style]} onLayout={(e) => tall.set(e.nativeEvent.layout.height)}>
        {words ? (
          <Txt as="small" accessibilityLiveRegion={on ? "polite" : "none"} accessibilityRole={on && tone === "wrong" ? "alert" : undefined} style={{ color: tone === "wrong" ? color.actionPressed : color.inkMuted }}>
            {words}
          </Txt>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  line: { position: "absolute", left: 0, right: 0, top: 0, paddingTop: 6 },
});
