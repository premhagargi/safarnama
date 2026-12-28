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
import { useRhythm } from "./rhythm";
import { WelcomeArt } from "./WelcomeArt";
import { useKeyboardUp, type SignIn } from "./useSignIn";

/** The paper growing for the code, and going back down. In step with the drawing that rises behind it. */
const GROW = LinearTransition.springify().mass(1).stiffness(150).damping(22);

/**
 * Signing in, the whole screen: the places we go up top, one after another, and
 * a sheet of paper below with one thing to do on it. Used by the first open and
 * by every "sign in" in the app, so guests only ever learn one page.
 */
export function SignInStage({ flow, why, corner }: { flow: SignIn; /** Said only when there is something to explain, like being signed out. */ why?: string; /** The way out: Skip, or close. */ corner: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useReanimatedKeyboardAnimation();
  const calm = useReducedMotion();
  const typing = useKeyboardUp();
  const onEmail = flow.step === "email";
  // The paper is short under the photos and grows for the code. Each height is known before it shows, so nothing lands twice.
  const { top, group, side, headline } = useRhythm();
  const foot = Math.max(insets.bottom + space.xs, space.gutter);
  const [tall, setTall] = useState({ email: 256 + top + group + foot, code: 318 + top + group + foot });
  // Signed in, the paper holds a title, the email and the six boxes, so the last drawing knows its room before it plays.
  const done = 146 + top + group + foot;
  // The first step has nowhere to slide in from.
  const [moved, setMoved] = useState(false);
  if (!onEmail && !moved) setMoved(true);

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
        <Animated.View style={[StyleSheet.absoluteFill, styles.clip, styles.sky, styles.past, blind]} pointerEvents="none">
          <Animated.View style={[StyleSheet.absoluteFill, inside]}>{moved ? <CodeArt width={width} height={left(tall.code)} sentAt={flow.waiting?.sentAt ?? 0} look={flow.trouble?.next === "retype" ? "wrong" : "sent"} /> : null}</Animated.View>
        </Animated.View>
      </Animated.View>
      {flow.step === "done" ? <WelcomeArt width={width} height={left(done)} from={left(tall.code) * 0.55} /> : null}
      <View style={[styles.top, { top: insets.top + space.s }]}>
        <View accessible accessibilityRole="image" accessibilityLabel="One X Destiny">
          <Animated.View style={onPhoto}>
            <Image source={require("~assets/logo-light.png")} style={styles.logo} contentFit="contain" />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, onArt]}>
            <Image source={require("~assets/logo-dark.png")} style={styles.logo} contentFit="contain" />
          </Animated.View>
        </View>
        {flow.step === "done" ? null : corner}
      </View>
      <Animated.View style={[styles.lift, panel]} pointerEvents="box-none">
      <Animated.View layout={calm ? undefined : GROW} style={styles.panel} onLayout={onPaper}>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: side, paddingTop: top, paddingBottom: foot }}>
          {onEmail ? (
            <Animated.View key="email" entering={moved && !calm ? FadeInLeft.duration(320) : undefined}>
              <Txt maxFontSizeMultiplier={1} accessibilityRole="header" accessibilityLabel="Places worth keeping" numberOfLines={1} style={[styles.headline, { fontSize: headline, lineHeight: Math.round(headline * 1.3) }]}>
                PLACES WORTH KEEPING
              </Txt>
              <Txt tone="soft" style={[styles.why, { marginBottom: group }]}>
                {why ?? "Sign in with your email"}
              </Txt>
              <EmailStep flow={flow} />
            </Animated.View>
          ) : (
            <Animated.View key="code" entering={calm ? undefined : FadeInRight.duration(340)}>
              <Txt maxFontSizeMultiplier={1.15} accessibilityRole="header" style={styles.title}>
                {flow.step === "done" ? "You’re signed in" : "Enter the code"}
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
  // A hair past the photo, so no line of it shows along the edge.
  past: { bottom: -2 },
  sky: { backgroundColor: "#cde7ec" },
  lift: { position: "absolute", left: 0, right: 0, bottom: 0 },
  panel: { flexShrink: 1, backgroundColor: color.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  title: { fontFamily: "DMSans_700Bold", fontSize: 26, lineHeight: 32, letterSpacing: -0.6, textAlign: "center" },
  // The one loud thing on the page. Everything else is quiet on purpose.
  headline: { fontFamily: "Anton_400Regular", color: color.action, textAlign: "center", letterSpacing: 0.2 },
  why: { textAlign: "center", marginTop: 4 },
  under: { position: "absolute", top: "100%", left: 0, right: 0, height: 600, backgroundColor: color.surface },
});
