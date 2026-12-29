import { router, useFocusEffect } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { shouldClose } from "~/morph/math";
import { FADE, SHEET } from "~/theme/motion";
import { color, radius, space } from "~/theme/tokens";
import { RoundButton } from "./Button";
import { Txt } from "./Txt";

const SheetContext = createContext<{ close: (after?: () => void) => void } | null>(null);

/** Slide the sheet away, then do something, like open the next screen. */
export function useSheet() {
  const sheet = useContext(SheetContext);
  if (!sheet) throw new Error("useSheet needs a <Sheet> around it");
  return sheet;
}

/**
 * A drawer over the screen the guest is on, which stays in view behind it.
 * It is a route of its own, so the phone's Back closes it. It rises with the
 * keyboard, so nothing inside moves when the keyboard opens.
 */
export function Sheet({ title, children, locked = false, media, foot, page }: { title: string; children: ReactNode; /** A photo across the top, in place of the title. It scrolls away with the rest. */ media?: ReactNode; /** Stays under the scrolling part. */ foot?: ReactNode; /** What the sheet is showing. A new one starts from the top. */ page?: string; /** Can't be dismissed while something is being sent. */ locked?: boolean }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const calm = useReducedMotion();
  const keyboard = useReanimatedKeyboardAnimation();
  const open = useSharedValue(0);
  const drag = useSharedValue(0);
  const tall = useSharedValue(height);
  const leaving = useRef(false);

  useEffect(() => {
    open.set(calm ? withTiming(1, FADE) : withSpring(1, SHEET));
  }, [calm, open]);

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
      open.set(calm ? withTiming(0, FADE, done) : withSpring(0, SHEET, done));
    },
    [calm, open]
  );

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!locked) close();
        return true;
      });
      return () => sub.remove();
    }, [close, locked])
  );

  const pull = usePanGesture({
    enabled: !locked,
    activeOffsetY: [-10, 10],
    onUpdate: (e) => {
      "worklet";
      drag.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      "worklet";
      if (shouldClose(e.translationY, e.velocityY, tall.get())) scheduleOnRN(close);
      else drag.set(withSpring(0, SHEET));
    },
  });

  const shade = useAnimatedStyle(() => ({ opacity: open.get() * (1 - Math.min(1, drag.get() / tall.get()) * 0.8) }));
  const room = height - insets.top - space.m;
  const panel = useAnimatedStyle(() => ({
    // With the keyboard up there is less room, and the top must stay on the screen.
    maxHeight: room + keyboard.height.get(),
    opacity: calm ? open.get() : 1,
    transform: [{ translateY: (calm ? 0 : (1 - open.get()) * tall.get()) + drag.get() + keyboard.height.get() }],
  }));

  return (
    <SheetContext.Provider value={{ close }}>
      <View style={styles.fill} accessibilityViewIsModal>
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]}>
          <Pressable style={styles.fill} onPress={() => !locked && close()} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View onLayout={(e) => tall.set(e.nativeEvent.layout.height)} style={[styles.panel, panel]}>
          {media ? null : <GestureDetector gesture={pull}>
            <View collapsable={false}>
              <View style={styles.grip} />
              <View style={styles.head}>
                <Txt as="title" accessibilityRole="header" style={styles.title}>
                  {title}
                </Txt>
                {locked ? <View style={styles.hold} /> : <RoundButton icon="close" label="Close" onPress={() => close()} />}
              </View>
            </View>
          </GestureDetector>}
          <ScrollView key={page} style={media ? styles.rounded : null} bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: foot ? 0 : Math.max(insets.bottom, space.l) + space.s }}>
            {media}
            {children}
          </ScrollView>
          {media ? (
            <>
              <GestureDetector gesture={pull}>
                <View collapsable={false} style={styles.handle}>
                  <View style={[styles.grip, styles.gripOnPhoto]} />
                </View>
              </GestureDetector>
              <View style={styles.closeOnPhoto}>
                <RoundButton icon="close" label="Close" on="photo" onPress={() => close()} />
              </View>
            </>
          ) : null}
          {foot ? <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 16) }]}>{foot}</View> : null}
          {/* More of the panel below the screen's edge, so the keyboard never shows a gap under it. */}
          {Platform.OS === "web" ? null : <View style={styles.under} />}
        </Animated.View>
      </View>
    </SheetContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: color.scrim },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: color.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  grip: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: color.line, marginTop: 10 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.m, paddingHorizontal: space.gutter, paddingTop: space.m, paddingBottom: space.m },
  title: { flex: 1, paddingTop: 7 },
  hold: { width: 44, height: 44 },
  rounded: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, overflow: "hidden" },
  handle: { position: "absolute", top: 0, left: 0, right: 64, height: 56, paddingLeft: 64 },
  gripOnPhoto: { backgroundColor: "rgba(255, 253, 249, 0.92)" },
  closeOnPhoto: { position: "absolute", top: 12, right: 12 },
  foot: { paddingTop: 16, paddingHorizontal: 20, backgroundColor: color.paper, borderTopWidth: 1, borderTopColor: color.paperLine },
  under: { position: "absolute", top: "100%", left: 0, right: 0, height: 600, backgroundColor: color.surface },
});
