import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { FadeInLeft, FadeInRight, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { between } from "~/morph/math";
import { FADE } from "~/theme/motion";
import { color, radius, space } from "~/theme/tokens";
import { Txt } from "~/ui/Txt";
import { CodeArt } from "./CodeArt";
import { CodeStep } from "./CodeStep";
import { EmailStep } from "./EmailStep";
import { PhotoReel, WIPE } from "./PhotoReel";
import { useKeyboardUp, type SignIn } from "./useSignIn";

/** The paper growing for the code, and going back down. In step with the drawing that rises behind it. */
const GROW = LinearTransition.springify().mass(1).stiffness(150).damping(22);

/**
 * Signing in, the whole screen: the places we go up top, one after another, and
 * a sheet of paper below with one thing to do on it. Used by the first open and
 * by every "sign in" in the app, so guests only ever learn one page.
 */
export function SignInStage({ flow, why, corner }: { flow: SignIn; /** What signing in gets them, for what they were doing. */ why: string; /** The way out: Skip, or close. */ corner: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useReanimatedKeyboardAnimation();
  const calm = useReducedMotion();
  const typing = useKeyboardUp();
  const onEmail = flow.step === "email";
  // The paper is short under the photos and grows for the code. Each height is known before it shows, so nothing lands twice.
  const foot = Math.max(insets.bottom, space.m);
  const [tall, setTall] = useState({ email: 244 + foot, code: 318 + foot });
  // The first step has nowhere to slide in from.
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!onEmail) setMoved(true);
  }, [onEmail]);

  // 0 with the photos, 1 with the drawing of the code on its way.
  const k = useSharedValue(onEmail ? 0 : 1);
  useEffect(() => {
    k.set(withTiming(onEmail ? 0 : 1, calm ? FADE : WIPE));
  }, [onEmail, calm, k]);

  const left = (paper: number) => Math.round(Math.max(height * 0.4, height - paper + radius.sheet));
  const reel = left(tall.email);
  const room = height - insets.top - space.m;
  const panel = useAnimatedStyle(() => ({ maxHeight: room + keyboard.height.get(), transform: [{ translateY: keyboard.height.get() }] }));
  // The photo moves up half as fast as the paper, so it feels further away.
  const photo = useAnimatedStyle(() => ({ transform: [{ translateY: keyboard.height.get() * 0.35 }] }));

  const onPaper = (e: LayoutChangeEvent) => {
    const now = Math.round(e.nativeEvent.layout.height);
    const step = onEmail ? "email" : "code";
    // A message under the field makes the paper taller for a moment. The photo stays put behind it.
    if (!typing && !flow.emailError && flow.step !== "done") setTall((t) => (Math.abs(t[step] - now) < 2 ? t : { ...t, [step]: now }));
  };

  const blind = useAnimatedStyle(() => (calm ? { opacity: k.get() } : { transform: [{ translateY: (1 - k.get()) * reel }] }));
  const inside = useAnimatedStyle(() => ({ transform: [{ translateY: calm ? 0 : (k.get() - 1) * reel * 0.6 }] }));
  const onPhoto = useAnimatedStyle(() => ({ opacity: 1 - between(k.get(), 0.85, 1) }));
  const onArt = useAnimatedStyle(() => ({ opacity: between(k.get(), 0.85, 1) }));

  return (
    <View style={[styles.page, !onEmail && styles.sky]}>
      <StatusBar style={onEmail ? "light" : "dark"} />
      <Animated.View style={[styles.photo, photo]}>
        <PhotoReel width={width} height={reel} paused={typing || !onEmail} />
        {/* Up over the photos when the code goes out, and back down if they change the email. */}
        <Animated.View style={[StyleSheet.absoluteFill, styles.clip, styles.sky, blind]} pointerEvents="none">
          <Animated.View style={[StyleSheet.absoluteFill, inside]}>{moved ? <CodeArt width={width} height={left(tall.code)} sentAt={flow.waiting?.sentAt ?? 0} look={flow.step === "done" ? "right" : flow.trouble?.next === "retype" ? "wrong" : "sent"} /> : null}</Animated.View>
        </Animated.View>
      </Animated.View>
      <View style={[styles.top, { top: insets.top + space.s }]}>
        <View accessible accessibilityRole="image" accessibilityLabel="One X Destiny">
          <Animated.View style={onPhoto}>
            <Image source={require("~assets/logo-light.png")} style={styles.logo} contentFit="contain" />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, onArt]}>
            <Image source={require("~assets/logo-dark.png")} style={styles.logo} contentFit="contain" />
          </Animated.View>
        </View>
        {corner}
      </View>
      <Animated.View style={[styles.lift, panel]} pointerEvents="box-none">
      <Animated.View layout={calm ? undefined : GROW} style={styles.panel} onLayout={onPaper}>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.gutter, paddingBottom: Math.max(insets.bottom, space.m) }}>
          {onEmail ? (
            <Animated.View key="email" entering={moved && !calm ? FadeInLeft.duration(320) : undefined}>
              <Txt maxFontSizeMultiplier={1.15} accessibilityRole="header" style={styles.title}>
                Places worth keeping.
              </Txt>
              <Txt tone="soft" style={styles.why}>
                {why}
              </Txt>
              <EmailStep flow={flow} />
            </Animated.View>
          ) : (
            <Animated.View key="code" entering={calm ? undefined : FadeInRight.duration(340)}>
              <Txt maxFontSizeMultiplier={1.15} accessibilityRole="header" style={styles.title}>
                {flow.step === "done" ? "Welcome in." : "Check your mail."}
              </Txt>
              <CodeStep flow={flow} typing={typing} />
            </Animated.View>
          )}
        </ScrollView>
        <View style={styles.under} />
      </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface, overflow: "hidden" },
  photo: { position: "absolute", top: 0, left: 0, right: 0 },
  clip: { overflow: "hidden" },
  top: { position: "absolute", left: space.gutter, right: space.gutter, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 98, height: 27 },
  sky: { backgroundColor: "#cde7ec" },
  lift: { position: "absolute", left: 0, right: 0, bottom: 0 },
  panel: { flexShrink: 1, backgroundColor: color.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  title: { fontFamily: "DMSans_700Bold", fontSize: 25, lineHeight: 30, letterSpacing: -0.7, color: color.action, textAlign: "center" },
  why: { textAlign: "center", marginTop: space.xs, marginBottom: space.m },
  under: { position: "absolute", top: "100%", left: 0, right: 0, height: 600, backgroundColor: color.surface },
});
