import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { BASE } from "~/theme/motion";
import { color, space } from "~/theme/tokens";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** A line that opens. What's inside is measured once, then slides open under it. */
export function Fold({ title, note, startOpen = false, plus = false, big = false, children }: { title: string; note?: string; startOpen?: boolean; /** A plus that turns into a cross, as on the site’s questions. */ plus?: boolean; /** A section heading with its note under it, as the site's "What's included". */ big?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  // Built the first time it opens, then kept.
  const [built, setBuilt] = useState(startOpen);
  const calm = useReducedMotion();
  const want = useSharedValue(startOpen ? 1 : 0);
  const inside = useSharedValue(0);
  const k = useDerivedValue(() => (calm ? want.get() : withTiming(want.get(), BASE)));
  const slide = useAnimatedStyle(() => ({ height: inside.get() * k.get(), opacity: k.get() }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${k.get() * (plus ? 135 : 180)}deg` }] }));
  const toggle = () => {
    want.set(open ? 0 : 1);
    setBuilt(true);
    setOpen(!open);
  };
  return (
    <View style={styles.fold}>
      <Press onPress={toggle} give={0.99} accessibilityState={{ expanded: open }} accessibilityLabel={note ? `${note}. ${title}` : title} style={styles.line}>
        {big ? (
          <View style={[styles.words, styles.bigWords]}>
            <Txt as="title" accessibilityRole="header">
              {title}
            </Txt>
            {note ? (
              <Txt as="small" tone="muted">
                {note}
              </Txt>
            ) : null}
          </View>
        ) : (
          <View style={styles.words}>
            {note ? (
              <Txt as="small" tone="muted">
                {note}
              </Txt>
            ) : null}
            <Txt as="strong">{title}</Txt>
          </View>
        )}
        <Animated.View style={turn}>
          <Icon name={plus ? "plus" : "chevronDown"} size={20} color={plus ? color.action : color.inkMuted} />
        </Animated.View>
      </Press>
      <Animated.View style={[styles.clip, slide]} accessibilityElementsHidden={!open} importantForAccessibility={open ? "auto" : "no-hide-descendants"}>
        {built ? (
          <View style={styles.content} onLayout={(e) => inside.set(e.nativeEvent.layout.height)}>
            {children}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fold: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  line: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 52, paddingVertical: space.m },
  words: { flex: 1 },
  bigWords: { gap: 4, paddingVertical: space.xs },
  clip: { overflow: "hidden" },
  content: { position: "absolute", left: 0, right: 0, top: 0, paddingBottom: space.l },
});
