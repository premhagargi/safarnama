import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { COMPANY, HELP, LEGAL, open, TRAVEL, YOURS, type Way } from "~/features/menu/ways";
import { withGuest } from "~/features/signin/ask";
import { call } from "~/lib/call";
import { useGuest } from "~/lib/session";
import { PHONE } from "~/lib/site";
import { between } from "~/morph/math";
import { FADE, SHEET } from "~/theme/motion";
import { color, space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

/** The site's menu, sliding in from the left over whatever is open. Drag it back or tap beside it to close. */
export default function MenuScreen() {
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const calm = useReducedMotion();
  const guest = useGuest();
  const wide = Math.min(width * 0.86, 380);
  const t = useSharedValue(0);
  const leaving = useRef(false);

  useEffect(() => {
    t.set(calm ? withTiming(1, FADE) : withSpring(1, SHEET));
  }, [calm, t]);

  const close = useCallback(
    (after?: () => void) => {
      if (leaving.current) return;
      leaving.current = true;
      const gone = () => {
        if (router.canGoBack()) router.back();
        else router.replace("/");
        if (after) requestAnimationFrame(after);
      };
      const done = (finished?: boolean) => {
        "worklet";
        if (finished) scheduleOnRN(gone);
      };
      t.set(calm ? withTiming(0, FADE, done) : withSpring(0, SHEET, done));
    },
    [calm, t]
  );
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close])
  );
  const drag = usePanGesture({
    activeOffsetX: -12,
    failOffsetY: [-14, 14],
    onUpdate: (e) => {
      "worklet";
      t.set(1 + Math.min(0, e.translationX) / wide);
    },
    onDeactivate: (e) => {
      "worklet";
      if (e.translationX < -wide * 0.28 || e.velocityX < -700) scheduleOnRN(close);
      else t.set(withSpring(1, SHEET));
    },
  });
  const shade = useAnimatedStyle(() => ({ opacity: t.get() }));
  const panel = useAnimatedStyle(() => ({ opacity: calm ? t.get() : 1, transform: [{ translateX: calm ? 0 : (t.get() - 1) * (wide + 24) }] }));
  const to = (way: Way) => () => close(() => open(way));

  return (
    <View style={styles.fill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]}>
        <Pressable style={styles.fill} onPress={() => close()} accessibilityRole="button" accessibilityLabel="Close the menu" />
      </Animated.View>
      <GestureDetector gesture={drag}>
        <Animated.View style={[styles.panel, { width: wide }, panel]}>
          <View style={[styles.head, { paddingTop: top + space.s }]}>
            <Image source={require("~assets/logo-dark.png")} style={styles.logo} contentFit="contain" accessibilityLabel="One X Destiny" />
            <RoundButton icon="close" label="Close the menu" onPress={() => close()} />
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {guest ? null : <Button label="Log in" onPress={() => close(() => withGuest("account"))} style={styles.login} />}
            {/* The five main ways, on one panel. */}
            <View style={styles.panelList}>
              {TRAVEL.map((w, i) => (
                <Follow key={w.label} t={t} order={i}>
                  <Press onPress={to(w)} give={0.985} accessibilityLabel={`${w.label}. ${w.note}`} style={[styles.main, i < TRAVEL.length - 1 && styles.mainLine]}>
                    {w.icon ? (
                      <View style={styles.badge}>
                        <Icon name={w.icon} size={19} color={color.ink} />
                      </View>
                    ) : null}
                    <View style={styles.fill}>
                      <Txt as="heading">{w.label}</Txt>
                      <Txt as="small" tone="muted" numberOfLines={1}>
                        {w.note}
                      </Txt>
                    </View>
                    <Icon name="chevronRight" size={16} color={color.inkMuted} />
                  </Press>
                </Follow>
              ))}
            </View>
            <Group title="Yours" ways={YOURS} to={to} />
            <Group title="Company" ways={COMPANY} to={to} />
            <Group title="Help" ways={HELP} to={to} />
            <View style={styles.legal}>
              {LEGAL.map((w) => (
                <Press key={w.label} onPress={to(w)} accessibilityRole="link" style={styles.legalLink}>
                  <Txt as="small" tone="muted" style={styles.under}>
                    {w.label}
                  </Txt>
                </Press>
              ))}
            </View>
          </ScrollView>
          {/* Always in reach, whatever is scrolled. */}
          <View style={[styles.foot, { paddingBottom: bottom + space.m }]}>
            <Press onPress={() => void call()} accessibilityLabel={`Call ${PHONE.display}`} style={styles.phone}>
              <Icon name="phone" size={18} color={color.action} />
              <Txt as="strong" style={styles.fill}>
                Call us
              </Txt>
              <Txt as="label" tone="soft">
                {PHONE.display}
              </Txt>
            </Press>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** The five big links come in one after the other, close behind the panel. */
function Follow({ t, order, children }: { t: SharedValue<number>; order: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const k = between(t.get(), 0.3 + order * 0.07, 0.72 + order * 0.07);
    return { opacity: k, transform: [{ translateX: (1 - k) * -22 }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** A short heading and its ways as chips that wrap: the whole menu fits on about one screen. */
function Group({ title, ways, to }: { title: string; ways: readonly Way[]; to: (w: Way) => () => void }) {
  return (
    <View style={styles.group}>
      <Txt as="kicker" tone="muted" accessibilityRole="header" style={styles.kicker}>
        {title}
      </Txt>
      <View style={styles.chips}>
        {ways.map((w) => (
          <Press key={w.label} onPress={to(w)} give={0.96} accessibilityRole="link" style={styles.chip}>
            <Txt as="label">{w.label}</Txt>
          </Press>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: color.scrim },
  panel: { position: "absolute", top: 0, bottom: 0, left: 0, backgroundColor: color.surface, borderTopRightRadius: 28, borderBottomRightRadius: 28, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.gutter, paddingBottom: space.m },
  logo: { width: 116, height: 32 },
  scroll: { paddingHorizontal: space.gutter, paddingBottom: space.xl, gap: space.xs },
  login: { marginBottom: space.m },
  panelList: { borderRadius: 20, backgroundColor: "#ffffff", borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, paddingHorizontal: space.m },
  main: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 60, paddingVertical: space.s },
  mainLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  badge: { width: 36, height: 36, borderRadius: 12, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  group: { paddingTop: space.xl },
  kicker: { textTransform: "uppercase", paddingBottom: space.s },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  chip: { minHeight: 40, justifyContent: "center", paddingHorizontal: space.l, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, backgroundColor: "#ffffff" },
  legal: { flexDirection: "row", flexWrap: "wrap", columnGap: space.gutter, paddingTop: space.xl },
  legalLink: { minHeight: 44, justifyContent: "center" },
  under: { textDecorationLine: "underline" },
  foot: { paddingHorizontal: space.gutter, paddingTop: space.s, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, backgroundColor: color.surface },
  phone: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 48 },
});
