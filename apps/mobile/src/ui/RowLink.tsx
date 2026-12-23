import { StyleSheet, View } from "react-native";
import { color, space } from "~/theme/tokens";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** A line that goes somewhere or does one thing. */
export function RowLink({ icon, title, detail, onPress, danger = false, right }: { icon: IconName; title: string; detail?: string; onPress: () => void; danger?: boolean; right?: string }) {
  return (
    <Press onPress={onPress} give={0.985} accessibilityLabel={detail ? `${title}. ${detail}` : title} style={styles.row}>
      <Icon name={icon} size={24} color={danger ? color.actionPressed : color.inkSoft} />
      <View style={styles.words}>
        <Txt as="strong" style={danger ? styles.danger : null}>
          {title}
        </Txt>
        {detail ? (
          <Txt as="small" tone="muted">
            {detail}
          </Txt>
        ) : null}
      </View>
      {right ? <Txt as="label">{right}</Txt> : null}
      <Icon name="chevronRight" size={18} color={color.inkMuted} />
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.l, minHeight: 64, paddingVertical: space.m, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  words: { flex: 1 },
  danger: { color: color.actionPressed },
});
