import { onlineManager } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { color, space } from "~/theme/tokens";
import { Button } from "./Button";
import { toast } from "./toast";
import { Txt } from "./Txt";

/** A calm message with one way forward. For empty screens and for things that went wrong. */
export function Notice({ title, text, children, style }: { title: string; text?: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.notice, style]}>
      <Txt as="title" accessibilityRole="header">
        {title}
      </Txt>
      {text ? <Txt tone="muted">{text}</Txt> : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

export function Trouble({ title, text, onRetry, busy, network = true }: { title: string; text?: string; onRetry: () => void; busy?: boolean; /** Loading something from the site, so a lost signal is the likely reason. */ network?: boolean }) {
  const retry = () => {
    // With no signal the retry waits for one. Say so, rather than seem to do nothing.
    if (network && !onlineManager.isOnline()) toast("You’re offline. This loads by itself once you’re back online.");
    onRetry();
  };
  return (
    <Notice title={title} text={text}>
      <Button label="Try again" busyLabel="Trying again" onPress={retry} busy={busy} />
    </Notice>
  );
}

/** Stands where something will be, in its exact shape. All of them breathe together. */
export function Ghost({ style }: { style?: StyleProp<ViewStyle> }) {
  const calm = useReducedMotion();
  const breath = useSharedValue(1);
  useEffect(() => {
    if (!calm) breath.set(withRepeat(withTiming(0.55, { duration: 850 }), -1, true));
    return () => cancelAnimation(breath);
  }, [breath, calm]);
  const breathing = useAnimatedStyle(() => ({ opacity: breath.get() }));
  return <Animated.View accessibilityElementsHidden importantForAccessibility="no" style={[styles.ghost, style, breathing]} />;
}

const styles = StyleSheet.create({
  notice: { padding: space.gutter, gap: space.s },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.m, marginTop: space.l },
  ghost: { backgroundColor: color.sunk, borderRadius: 10 },
});
