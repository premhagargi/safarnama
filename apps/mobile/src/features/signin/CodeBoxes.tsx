import { useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { StyleSheet, TextInput, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from "react-native-reanimated";
import { QUICK } from "~/theme/motion";
import { color, space, type } from "~/theme/tokens";
import { Txt } from "~/ui/Txt";

const PLACES = [0, 1, 2, 3, 4, 5];

export interface CodeBoxesRef {
  focus: () => void;
}

/**
 * Six boxes drawn over one real field, so the phone's own code suggestion, a
 * long-press paste and a screen reader all meet an ordinary text field.
 */
export function CodeBoxes({ value, onChange, look, busy, ref }: { value: string; onChange: (v: string) => void; look: "plain" | "wrong" | "right"; busy: boolean; ref?: Ref<CodeBoxesRef> }) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [on, setOn] = useState(false);
  const calm = useReducedMotion();
  const nudge = useSharedValue(0);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), []);

  useEffect(() => {
    if (look !== "wrong" || calm) return;
    nudge.set(withSequence(withTiming(-7, { duration: 55 }), withTiming(6, { duration: 75 }), withTiming(-3, { duration: 65 }), withTiming(0, { duration: 60 })));
  }, [look, calm, nudge]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.get() }] }));

  return (
    <Animated.View style={[styles.row, moving]}>
      {PLACES.map((i) => {
        const here = on && !busy && look !== "right" && i === Math.min(value.length, 5);
        return (
          <Box key={i} at={i} right={look === "right"} style={[styles.box, value[i] ? styles.filled : null, here && styles.here, look === "wrong" && styles.wrong]}>
            {value[i] ? (
              <Animated.View entering={calm ? undefined : ZoomIn.duration(150)}>
                <Txt as="title" maxFontSizeMultiplier={1.2} style={styles.digit}>
                  {value[i]}
                </Txt>
              </Animated.View>
            ) : here ? (
              <Caret />
            ) : null}
          </Box>
        );
      })}
      <TextInput
        ref={input}
        value={value}
        onChangeText={onChange}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        editable={!busy && look !== "right"}
        accessibilityLabel="6-digit code from the mail"
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        importantForAutofill="yes"
        caretHidden
        // Room for "482 913" or a whole pasted line; only the digits are kept.
        maxLength={40}
        selectionColor="transparent"
        style={styles.input}
      />
    </Animated.View>
  );
}

/** Between one box turning green and the next, in ms. */
const WAVE = 55;
const SPLIT = { mass: 1, stiffness: 210, damping: 21 };

/** The boxes start together in the middle, where the email field was, and spread out to their places one after another. */
function Box({ at, right, style, children }: { at: number; /** The code was right: turn green when its turn comes, with a small swell. */ right: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const calm = useReducedMotion();
  const out = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (!calm) out.set(withDelay(120 + Math.abs(at - 2.5) * 38, withSpring(1, SPLIT)));
  }, [at, calm, out]);
  const green = useSharedValue(0);
  const swell = useSharedValue(1);
  useEffect(() => {
    if (!right) {
      green.set(0);
      return;
    }
    const turn = calm ? 0 : at * WAVE;
    green.set(withDelay(turn, withTiming(1, { duration: 160 })));
    if (!calm) swell.set(withDelay(turn, withSequence(withTiming(1.1, { duration: 110 }), withSpring(1, { mass: 1, stiffness: 320, damping: 15 }))));
  }, [at, calm, green, right, swell]);
  const spread = useAnimatedStyle(() => ({ opacity: Math.min(1, out.get() * 1.6), transform: [{ translateX: (1 - out.get()) * (2.5 - at) * 52 }, { scale: (0.8 + out.get() * 0.2) * swell.get() }] }));
  const lit = useAnimatedStyle(() => ({ opacity: green.get() }));
  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[style, spread]}>
      <Animated.View style={[styles.right, lit]} />
      {children}
    </Animated.View>
  );
}

function Caret() {
  const calm = useReducedMotion();
  const k = useSharedValue(1);
  useEffect(() => {
    if (!calm) k.set(withRepeat(withSequence(withTiming(1, { duration: 450 }), withTiming(0, QUICK), withTiming(0, { duration: 320 }), withTiming(1, QUICK)), -1));
    return () => cancelAnimation(k);
  }, [calm, k]);
  const style = useAnimatedStyle(() => ({ opacity: k.get() }));
  return <Animated.View style={[styles.caret, style]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.s },
  box: { flex: 1, maxWidth: 64, height: 56, borderRadius: 16, borderWidth: 1.5, borderColor: color.sunk, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  filled: { backgroundColor: "#ffffff", borderColor: color.line },
  here: { borderColor: color.ink, backgroundColor: "#ffffff" },
  wrong: { borderColor: color.action },
  // Covers the box's own edge too.
  right: { position: "absolute", left: -1.5, right: -1.5, top: -1.5, bottom: -1.5, borderRadius: 16, backgroundColor: color.sage },
  digit: { fontVariant: ["tabular-nums"], lineHeight: 26 },
  caret: { width: 2, height: 26, borderRadius: 1, backgroundColor: color.ink },
  // Android draws a field's text even when its colour is transparent, so the digits showed twice.
  // Near-zero opacity hides the field on every platform and keeps it focusable, pasteable and autofillable.
  input: { ...StyleSheet.absoluteFill, ...type.title, opacity: 0.011, color: "transparent", backgroundColor: "transparent", outlineStyle: "none" as never },
});
