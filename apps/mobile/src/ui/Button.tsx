import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { color, radius, space } from "~/theme/tokens";
import { Icon, type IconName } from "./Icon";
import { Pop } from "./Pop";
import { Press } from "./Press";
import { Txt } from "./Txt";

type Kind = "primary" | "ink" | "quiet" | "plain" | "danger";

const FILL: Record<Kind, string> = { primary: color.action, ink: color.ink, quiet: color.sunk, plain: "transparent", danger: "transparent" };
const INK: Record<Kind, string> = { primary: color.onAction, ink: color.cream, quiet: color.ink, plain: color.ink, danger: color.actionPressed };

/** While it works, the label stays in place unseen, so the button never changes width. */
export function Button({
  label,
  busyLabel,
  onPress,
  kind = "primary",
  icon,
  busy = false,
  disabled = false,
  hint,
  style,
}: {
  label: string;
  /** Said to a screen reader while busy, like "Sending the code". */
  busyLabel?: string;
  onPress: () => void;
  kind?: Kind;
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const ink = INK[kind];
  return (
    <Press
      onPress={onPress}
      disabled={busy || disabled}
      faded={disabled && !busy}
      accessibilityLabel={busy ? (busyLabel ?? label) : label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: busy || disabled, busy }}
      style={[styles.button, { backgroundColor: FILL[kind] }, style]}
    >
      <View style={[styles.inside, busy && styles.unseen]}>
        <Txt as="strong" numberOfLines={1} style={{ color: ink }}>
          {label}
        </Txt>
        {icon ? <Icon name={icon} size={18} color={ink} /> : null}
      </View>
      {busy ? <ActivityIndicator color={ink} style={StyleSheet.absoluteFill} /> : null}
    </Press>
  );
}

const GROUND = { page: color.sunk, photo: color.onPhoto, row: "transparent" } as const;

/** A round button that is only an icon. `on` says where it sits: on a photo, on the page, or in a list, where it stays quiet. */
export function RoundButton({ icon, label, onPress, on = "page", filled, selected }: { icon: IconName; label: string; onPress: () => void; on?: "page" | "photo" | "row"; filled?: boolean; selected?: boolean }) {
  return (
    <Press onPress={onPress} give={0.92} accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }} hitSlop={4} style={[styles.round, { backgroundColor: GROUND[on] }]}>
      <Pop on={Boolean(selected)}>
        <Icon name={icon} size={19} color={on === "photo" ? color.cream : color.ink} filled={filled} />
      </Pop>
    </Press>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: radius.pill, paddingHorizontal: space.xl, alignItems: "center", justifyContent: "center" },
  inside: { flexDirection: "row", alignItems: "center", gap: space.s },
  unseen: { opacity: 0 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
