import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { color, space } from "~/theme/tokens";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** One thing that is on or off. The whole line is the target. */
export function Switch({ title, detail, on, onChange, last = false }: { title: string; detail: string; on: boolean; onChange: (on: boolean) => void; last?: boolean }) {
  const calm = useReducedMotion();
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    t.set(calm ? Number(on) : withTiming(Number(on), { duration: 180 }));
  }, [on, calm, t]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.get(), [0, 1], ["#a9a4ad", color.ok]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: t.get() * 20 }] }));
  return (
    <Press give={0.99} onPress={() => onChange(!on)} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${title}. ${detail}`} style={[styles.row, !last && styles.line]}>
      <View style={styles.words}>
        <Txt as="strong">{title}</Txt>
        <Txt as="small" tone="muted">
          {detail}
        </Txt>
      </View>
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.l, minHeight: 68, paddingVertical: space.m },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  words: { flex: 1 },
  track: { width: 52, height: 32, borderRadius: 16, padding: 3 },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: "#ffffff" },
});
