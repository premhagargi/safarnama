import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { FadeInLeft, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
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
  const [tall, setTall] = useState(height * 0.52);
  // The code step is as tall as the email step, so the paper stays still while its words change.
  const [first, setFirst] = useState(0);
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

  const reel = Math.round(Math.max(height * 0.4, height - tall + radius.sheet));
  const room = height - insets.top - space.m;
  const panel = useAnimatedStyle(() => ({ maxHeight: room + keyboard.height.get(), transform: [{ translateY: keyboard.height.get() }] }));
  // The photo moves up half as fast as the paper, so it feels further away.
  const photo = useAnimatedStyle(() => ({ transform: [{ translateY: keyboard.height.get() * 0.35 }] }));

  const blind = useAnimatedStyle(() => (calm ? { opacity: k.get() } : { transform: [{ translateY: (1 - k.get()) * reel }] }));
  const inside = useAnimatedStyle(() => ({ transform: [{ translateY: calm ? 0 : (k.get() - 1) * reel * 0.6 }] }));
  const onPhoto = useAnimatedStyle(() => ({ opacity: 1 - between(k.get(), 0.85, 1) }));
  const onArt = useAnimatedStyle(() => ({ opacity: between(k.get(), 0.85, 1) }));

  return (
    <View style={styles.page}>
      <StatusBar style={onEmail ? "light" : "dark"} />
      <Animated.View style={[styles.photo, photo]}>
        <PhotoReel width={width} height={reel} paused={typing || !onEmail} />
        {/* Up over the photos when the code goes out, and back down if they change the email. */}
        <Animated.View style={[StyleSheet.absoluteFill, styles.clip, blind]} pointerEvents="none">
          <Animated.View style={[StyleSheet.absoluteFill, inside]}>{moved ? <CodeArt width={width} height={reel} sentAt={flow.waiting?.sentAt ?? 0} look={flow.step === "done" ? "right" : flow.trouble?.next === "retype" ? "wrong" : "sent"} /> : null}</Animated.View>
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
      <Animated.View style={[styles.panel, panel]} onLayout={(e) => !typing && setTall(e.nativeEvent.layout.height)}>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: Math.max(insets.bottom, space.l) + space.s }}>
          {onEmail ? (
            <Animated.View key="email" onLayout={(e) => setFirst(e.nativeEvent.layout.height)} entering={moved && !calm ? FadeInLeft.duration(320) : undefined}>
              <Txt maxFontSizeMultiplier={1.15} accessibilityRole="header" style={styles.title}>
                Places worth keeping.
              </Txt>
              <Txt tone="soft" style={styles.why}>
                {why}
              </Txt>
              <EmailStep flow={flow} />
            </Animated.View>
          ) : (
            <Animated.View key="code" style={{ minHeight: first }} entering={calm ? undefined : FadeInRight.duration(340)}>
              <Txt maxFontSizeMultiplier={1.15} accessibilityRole="header" style={styles.title}>
                {flow.step === "done" ? "Welcome in." : "Check your mail."}
              </Txt>
              <CodeStep flow={flow} typing={typing} />
            </Animated.View>
          )}
        </ScrollView>
        <View style={styles.under} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface, overflow: "hidden" },
  photo: { position: "absolute", top: 0, left: 0, right: 0 },
  clip: { overflow: "hidden" },
  top: { position: "absolute", left: space.gutter, right: space.gutter, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 116, height: 32 },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: color.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  title: { fontFamily: "DMSans_700Bold", fontSize: 32, lineHeight: 37, letterSpacing: -1.1, color: color.action, textAlign: "center" },
  why: { textAlign: "center", marginTop: space.s, marginBottom: space.l },
  under: { position: "absolute", top: "100%", left: 0, right: 0, height: 600, backgroundColor: color.surface },
});
