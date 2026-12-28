import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "~/ui/Icon";
import { font, usePalette } from "~/ui/theme";

/** A tappable row in a grouped list. */
export function Row({
  icon,
  label,
  detail,
  count,
  onPress,
  right,
  tone = "normal",
  last,
}: {
  icon?: IconName;
  label: string;
  detail?: string;
  count?: number;
  onPress?: () => void;
  right?: ReactNode;
  tone?: "normal" | "danger";
  last?: boolean;
}) {
  const p = usePalette();
  const ink = tone === "danger" ? p.danger : p.ink;
  const content = (
    <>
      {icon && (
        <View style={[styles.iconWell, { backgroundColor: p.sunken }]}>
          <Icon name={icon} size={19} color={tone === "danger" ? p.danger : p.inkSoft} />
        </View>
      )}
      <View style={[styles.body, !last && { borderBottomColor: p.line, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        <View style={styles.text}>
          <Text numberOfLines={1} style={[styles.label, { color: ink }]}>
            {label}
          </Text>
          {detail ? (
            <Text numberOfLines={2} style={[styles.detail, { color: p.muted }]}>
              {detail}
            </Text>
          ) : null}
        </View>
        {count ? (
          <View style={[styles.count, { backgroundColor: p.accentSoft }]}>
            <Text style={[styles.countText, { color: p.accent }]}>{count > 99 ? "99+" : count}</Text>
          </View>
        ) : null}
        {right}
        {onPress && !right ? <Icon name="chevronRight" size={16} color={p.muted} /> : null}
      </View>
    </>
  );
  // A row with its own buttons (or none) isn't a button itself, so its buttons stay reachable.
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} waiting` : label}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? p.sunken : "transparent" }]}
    >
      {content}
    </Pressable>
  );
}

export function Group({ title, children, footer }: { title?: string; children: ReactNode; footer?: string }) {
  const p = usePalette();
  return (
    <View style={styles.group}>
      {title ? <Text style={[styles.groupTitle, { color: p.muted }]}>{title}</Text> : null}
      <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.line }]}>{children}</View>
      {footer ? <Text style={[styles.footer, { color: p.muted }]}>{footer}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingLeft: 14, minHeight: 56 },
  iconWell: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginRight: 12 },
  body: { flex: 1, flexDirection: "row", alignItems: "center", alignSelf: "stretch", paddingRight: 14, gap: 8, paddingVertical: 10 },
  text: { flex: 1, minWidth: 0 },
  label: { fontFamily: font.medium, fontSize: 15.5 },
  detail: { fontFamily: font.regular, fontSize: 13, marginTop: 2, lineHeight: 17 },
  count: { minWidth: 24, height: 22, borderRadius: 11, paddingHorizontal: 7, alignItems: "center", justifyContent: "center" },
  countText: { fontFamily: font.semibold, fontSize: 12 },
  group: { marginTop: 22 },
  groupTitle: { fontFamily: font.medium, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", marginLeft: 6, marginBottom: 8 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  footer: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, marginTop: 8, marginHorizontal: 6 },
});
