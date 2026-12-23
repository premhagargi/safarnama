import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Icon, type IconName } from "./Icon";
import type { ScannerTheme } from "./theme";

type Weight = keyof ScannerTheme["font"];

/** Text that grows with the phone's own setting, up to a point where the screen would stop working. */
export function Words({ t, size, weight = "regular", color, max = 1.6, style, ...rest }: TextProps & { t: ScannerTheme; size: number; weight?: Weight; color?: string; max?: number }) {
  return <Text maxFontSizeMultiplier={max} {...rest} style={[{ fontSize: size, lineHeight: Math.round(size * (size > 22 ? 1.12 : 1.36)), color: color ?? t.text, letterSpacing: size > 22 ? -size * 0.028 : 0 }, t.font[weight], style]} />;
}

export function RoundButton({ icon, label, onPress, color, ink, on }: { icon: IconName; label: string; onPress(): void; color: string; ink: string; on?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} onPress={onPress} hitSlop={6} style={({ pressed }) => [s.round, { backgroundColor: on ? ink : color, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={20} color={on ? color : ink} weight={2} />
    </Pressable>
  );
}

export function PillButton({ t, label, onPress, tone = "action", busy, disabled, style, icon }: { t: ScannerTheme; label: string; onPress(): void; tone?: "action" | "soft" | "camera"; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; icon?: IconName }) {
  const [back, ink] = tone === "action" ? [t.action, t.onAction] : tone === "soft" ? [t.helpButton, t.text] : [t.cameraButton, t.onCamera];
  const off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress} style={({ pressed }) => [s.pill, { backgroundColor: back, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {/* The label keeps its place while busy, so the button doesn't change size. */}
      <View style={[s.pillRow, busy && s.gone]}>
        {icon && <Icon name={icon} size={18} color={ink} weight={2} />}
        <Words t={t} size={16} weight="medium" color={ink} max={1.35} numberOfLines={2} style={s.center}>
          {label}
        </Words>
      </View>
      {busy && <ActivityIndicator color={ink} style={StyleSheet.absoluteFill} />}
    </Pressable>
  );
}

/** The panel at the top of every scanning screen. Its colour says how things are going, and its words say it too. */
export function Panel({ color, height, children }: { color: string; height?: number; children: ReactNode }) {
  return (
    <View style={{ minHeight: height, paddingBottom: CURVE + 4 }}>
      <View style={[StyleSheet.absoluteFill, { bottom: CURVE - 1, backgroundColor: color }]} />
      <Svg style={s.curve} width="100%" height={CURVE} viewBox="0 0 100 24" preserveAspectRatio="none">
        <Path d="M0 0Q50 48 100 0Z" fill={color} />
      </Svg>
      {children}
    </View>
  );
}
export const CURVE = 24;

const s = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  pill: { minHeight: 50, borderRadius: 25, paddingHorizontal: 18, paddingVertical: 8, alignItems: "center", justifyContent: "center" },
  pillRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  gone: { opacity: 0 },
  center: { textAlign: "center" },
  curve: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
