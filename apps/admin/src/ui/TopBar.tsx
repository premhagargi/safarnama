import { Image } from "expo-image";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "~/ui/Icon";
import { font, usePalette } from "~/ui/theme";

export function IconButton({
  icon,
  label,
  onPress,
  busy,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={busy}
      hitSlop={4}
      style={({ pressed }) => [styles.iconBtn, { backgroundColor: pressed ? p.sunken : "transparent" }]}
    >
      {busy ? <ActivityIndicator size="small" color={p.muted} /> : <Icon name={icon} size={21} color={p.inkSoft} />}
    </Pressable>
  );
}

/** The app's top bar: the brand on the main screen, a back button and title on others. */
export function TopBar({ title, onBack, right }: { title?: string; onBack?: () => void; right?: ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top, backgroundColor: p.surface, borderBottomColor: p.line }]}>
      <View style={styles.row}>
        {onBack ? (
          <IconButton icon="chevronLeft" label="Back" onPress={onBack} />
        ) : (
          <Image
            source={p.dark ? require("../../assets/logo-light.png") : require("../../assets/logo-dark.png")}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="One X Destiny"
          />
        )}
        {title ? (
          <Text numberOfLines={1} style={[styles.title, { color: p.ink }]} accessibilityRole="header">
            {title}
          </Text>
        ) : (
          <View style={styles.spacer} />
        )}
        <View style={styles.right}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { height: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: 8, gap: 4 },
  logo: { width: 104, height: 29, marginLeft: 8 },
  title: { flex: 1, fontFamily: font.semibold, fontSize: 16, marginLeft: 2 },
  spacer: { flex: 1 },
  right: { flexDirection: "row", alignItems: "center" },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
