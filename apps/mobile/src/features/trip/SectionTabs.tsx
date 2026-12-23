import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { BASE } from "~/theme/motion";
import { color, space, TAP } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

export type SectionId = "plan" | "stay" | "included" | "questions";

export const SECTIONS: { id: SectionId; label: string }[] = [
  { id: "plan", label: "Plan" },
  { id: "stay", label: "Stay" },
  { id: "included", label: "Included" },
  { id: "questions", label: "Questions" },
];

/** Jumps to a part of the page, and follows along as the page scrolls. One line slides under the current one. */
export function SectionTabs({ here, onPick, height }: { here: SectionId; onPick: (id: SectionId) => void; height: number }) {
  const [spots, setSpots] = useState<Partial<Record<SectionId, { x: number; width: number }>>>({});
  const calm = useReducedMotion();
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const spot = spots[here];
  useEffect(() => {
    if (!spot) return;
    const still = calm || width.get() === 0;
    x.set(still ? spot.x : withTiming(spot.x, BASE));
    width.set(still ? spot.width : withTiming(spot.width, BASE));
  }, [calm, spot, width, x]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], width: width.get() }));
  return (
    <View style={[styles.tabs, { height }]} accessibilityRole="tablist">
      {SECTIONS.map(({ id, label }) => (
        <Press
          key={id}
          onPress={() => onPick(id)}
          onLayout={({ nativeEvent: { layout } }) => setSpots((all) => ({ ...all, [id]: { x: layout.x, width: layout.width } }))}
          accessibilityRole="tab"
          accessibilityState={{ selected: here === id }}
          style={styles.tab}
        >
          <Txt as="label" tone={here === id ? "ink" : "muted"} maxFontSizeMultiplier={1.2}>
            {label}
          </Txt>
        </Press>
      ))}
      <Animated.View style={[styles.line, line]} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", justifyContent: "space-between", gap: space.xs, paddingHorizontal: space.gutter, backgroundColor: color.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  tab: { justifyContent: "center", alignItems: "center", minWidth: TAP },
  line: { position: "absolute", left: 0, bottom: 0, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: color.action },
});
