import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { QUICK } from "~/theme/motion";
import { color, face, space } from "~/theme/tokens";
import { Txt } from "~/ui/Txt";
import { Panel } from "../site/kit";
import { useScroll } from "../site/scroll";
import { WAY_IN } from "./content";

/** How joining works. The line draws itself down the steps as they come up the screen, and each one lights as it is reached. */
export function JoinSteps({ sectionTop }: { /** Where the section starts on the page. */ sectionTop: SharedValue<number> }) {
  const scroll = useScroll();
  const calm = useReducedMotion();
  const { height } = useWindowDimensions();
  const top = useSharedValue(0);
  const tall = useSharedValue(1);
  const drawn = useDerivedValue(() => {
    if (calm) return 1;
    const start = sectionTop.get() + top.get() - height * 0.72;
    return Math.min(1, Math.max(0, (scroll.get() - start) / (tall.get() * 0.92)));
  });
  const line = useAnimatedStyle(() => ({ transform: [{ scaleY: drawn.get() }] }));
  return (
    <View
      onLayout={(e) => {
        top.set(e.nativeEvent.layout.y);
        tall.set(Math.max(1, e.nativeEvent.layout.height));
      }}
      style={styles.steps}
    >
      <View style={styles.track} />
      <Animated.View style={[styles.track, styles.line, line]} />
      {WAY_IN.map((w, i) => (
        <Step key={w.step} at={i / WAY_IN.length} drawn={drawn} {...w} />
      ))}
    </View>
  );
}

function Step({ at, drawn, step, title, line }: { at: number; drawn: SharedValue<number>; step: string; title: string; line: string }) {
  const on = useDerivedValue(() => withTiming(drawn.get() >= at - 0.01 ? 1 : 0, QUICK));
  const lit = useAnimatedStyle(() => ({ opacity: on.get(), transform: [{ scale: 0.4 + on.get() * 0.6 }] }));
  return (
    <View accessible accessibilityLabel={`${title}. ${line}`}>
      <View style={styles.ring}>
        <Animated.View style={[styles.dot, lit]} />
      </View>
      <Panel>
        <Txt maxFontSizeMultiplier={1.2} style={styles.numeral}>
          {step}
        </Txt>
        <Txt as="title">{title}</Txt>
        <Txt tone="muted">{line}</Txt>
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { gap: space.l, paddingLeft: 34 },
  track: { position: "absolute", left: 11, top: 38, bottom: 60, width: 2, borderRadius: 1, backgroundColor: color.paperLine },
  line: { backgroundColor: color.action, transformOrigin: "top" },
  ring: { position: "absolute", left: -34, top: 26, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.action, backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.action },
  numeral: { fontFamily: face.light, fontSize: 32, lineHeight: 36, color: color.action },
});
