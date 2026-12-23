import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptic } from "~/lib/haptics";
import { space } from "~/theme/tokens";
import { Txt } from "~/ui/Txt";

const BACK = { stiffness: 120, damping: 9 };
const MOST = 14;

/** The card, as something to hold: it leans under a finger, and the light moves across it. */
export function MemberCard({ name, standing }: { name: string; standing: string }) {
  const calm = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const wide = useSharedValue(340);
  const lean = usePanGesture({
    enabled: !calm,
    activeOffsetX: [-6, 6],
    failOffsetY: [-24, 24],
    onActivate: () => {
      "worklet";
      scheduleOnRN(haptic.tick);
    },
    onUpdate: (e) => {
      "worklet";
      const half = wide.get() / 2;
      x.set(Math.max(-1, Math.min(1, e.translationX / half)));
      y.set(Math.max(-1, Math.min(1, e.translationY / half)));
    },
    onFinalize: () => {
      "worklet";
      x.set(withSpring(0, BACK));
      y.set(withSpring(0, BACK));
    },
  });
  const held = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateX: `${-y.get() * MOST}deg` }, { rotateY: `${x.get() * MOST}deg` }] }));
  const light = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * Math.abs(x.get()), transform: [{ translateX: x.get() * wide.get() * 0.7 }, { rotate: "18deg" }] }));
  return (
    <GestureDetector gesture={lean}>
      <Animated.View onLayout={(e) => wide.set(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Your Club card. ${name}, ${standing}`} style={[styles.card, held]}>
        <View style={styles.face}>
          <Animated.View pointerEvents="none" style={[styles.light, light]}>
            <LinearGradient colors={["rgba(255,246,234,0)", "rgba(255,246,234,0.13)", "rgba(255,246,234,0)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.fill} />
          </Animated.View>
          <Image source={require("~assets/logo-light.png")} style={styles.logo} contentFit="contain" />
          <View style={styles.foot}>
            <Txt as="heading" tone="cream" numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.fill}>
              {name}
            </Txt>
            <Txt as="label" tone="creamDim" maxFontSizeMultiplier={1.2}>
              {standing}
            </Txt>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: { width: "100%", maxWidth: 380, aspectRatio: 1.58, alignSelf: "center", borderRadius: 24, backgroundColor: "#1c1b21", boxShadow: "0 18px 32px -14px rgba(28, 27, 33, 0.5)" },
  face: { flex: 1, borderRadius: 24, overflow: "hidden", padding: space.gutter, justifyContent: "space-between" },
  light: { position: "absolute", top: "-40%", bottom: "-40%", left: "30%", width: "40%" },
  logo: { width: 124, height: 34 },
  foot: { flexDirection: "row", alignItems: "baseline", gap: space.m },
});
