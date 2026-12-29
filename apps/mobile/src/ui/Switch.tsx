import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { color, space } from "~/theme/tokens";
import { Press } from "./Press";
import { Txt } from "./Txt";

const TRACK = { width: 46, height: 28 };
const INSET = 3;
const KNOB = TRACK.height - INSET * 2;
/** How far the knob moves: from inset to inset, never past the edge. */
const TRAVEL = TRACK.width - INSET * 2 - KNOB;

/** One thing that is on or off. The whole line is the target. */
export function Switch({ title, detail, on, onChange, last = false }: { title: string; detail: string; on: boolean; onChange: (on: boolean) => void; last?: boolean }) {
  const calm = useReducedMotion();
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    t.set(calm ? Number(on) : withTiming(Number(on), { duration: 180 }));
  }, [on, calm, t]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.get(), [0, 1], ["#a9a4ad", color.ok]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: t.get() * TRAVEL }] }));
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
  row: { flexDirection: "row", alignItems: "center", gap: space.l, minHeight: 58, paddingVertical: space.m },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  words: { flex: 1 },
  // Its own size whatever the words beside it do.
  track: { width: TRACK.width, height: TRACK.height, borderRadius: TRACK.height / 2, padding: INSET, flexShrink: 0, justifyContent: "center" },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: "#ffffff", boxShadow: "0 1px 3px rgba(28, 27, 33, 0.28)" },
});
