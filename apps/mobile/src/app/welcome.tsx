import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CodeStep } from "~/features/signin/CodeStep";
import { EmailStep } from "~/features/signin/EmailStep";
import { useKeyboardUp, useSignIn } from "~/features/signin/useSignIn";
import { welcomedStore } from "~/lib/prefs";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

const go = () => {
  welcomedStore.set(true);
  router.replace("/");
};

/** The first time the app opens, and never again. Signing in is offered, not asked for: Skip is as easy to reach. */
export default function Welcome() {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useReanimatedKeyboardAnimation();
  const flow = useSignIn(go);
  const typing = useKeyboardUp();
  const [tall, setTall] = useState(0);
  // Both steps are as tall as the first, so the photo stays where it is.
  const [form, setForm] = useState(0);
  const onEmail = flow.step === "email";
  const room = height - insets.top - space.m;
  const panel = useAnimatedStyle(() => ({ maxHeight: room + keyboard.height.get(), transform: [{ translateY: keyboard.height.get() }] }));

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      {/* Reaches a little under the panel, whose curve it shows through. */}
      <View style={[styles.photo, { height: Math.max(height * 0.42, height - tall + radius.sheet) }]}>
        <Image source={require("~assets/first-open.webp")} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: "70%", top: "78%" }} accessibilityLabel="A decorated camel on the white salt flats of Kutch" />
        <LinearGradient colors={["rgba(255,253,249,0.55)", "rgba(255,253,249,0)"]} style={styles.light} />
      </View>
      <View style={[styles.top, { top: insets.top + space.s }]}>
        <Image source={require("~assets/logo-dark.png")} style={styles.logo} contentFit="contain" accessibilityLabel="One X Destiny" />
        <Press onPress={go} accessibilityLabel="Skip, and look at the trips" style={styles.skip}>
          <Txt as="label">Skip</Txt>
        </Press>
      </View>
      <Animated.View style={[styles.panel, panel]} onLayout={(e) => setTall(e.nativeEvent.layout.height)}>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.xl, paddingBottom: Math.max(insets.bottom, space.l) + space.s }}>
          <View style={{ minHeight: onEmail ? undefined : form }} onLayout={(e) => onEmail && setForm(e.nativeEvent.layout.height)}>
            <Txt as="display" accessibilityRole="header" style={styles.title}>
              {onEmail ? "Trips that fit the leave you have." : "Enter the code"}
            </Txt>
            {onEmail ? <EmailStep flow={flow} /> : <CodeStep flow={flow} typing={typing} />}
          </View>
        </ScrollView>
        <View style={styles.under} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.sunk },
  photo: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
  light: { position: "absolute", top: 0, left: 0, right: 0, height: 150 },
  top: { position: "absolute", left: space.gutter, right: space.gutter, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 116, height: 32 },
  skip: { height: 44, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.surface, alignItems: "center", justifyContent: "center" },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: color.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  title: { marginBottom: space.l },
  under: { position: "absolute", top: "100%", left: 0, right: 0, height: 600, backgroundColor: color.surface },
});
