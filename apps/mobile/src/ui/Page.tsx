import { router } from "expo-router";
import type { ReactNode } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, space } from "~/theme/tokens";
import { RoundButton } from "./Button";
import { Txt } from "./Txt";

/** A plain screen: Back, its name, and what's on it. On the bottom bar there is nothing to go back to, so it has the menu instead. */
export function Page({ title, onBack, right, children }: { title: string; onBack?: () => void; right?: ReactNode; children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <View style={[styles.bar, { paddingTop: top + space.s }]}>
        {onBack ? <RoundButton icon="arrowLeft" label="Back" onPress={onBack} /> : <RoundButton icon="menu" label="Menu" onPress={() => router.push("/menu")} />}
        <Txt as="heading" accessibilityRole="header" numberOfLines={2} style={styles.title}>
          {title}
        </Txt>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  bar: { flexDirection: "row", alignItems: "center", gap: space.m, paddingHorizontal: space.gutter, paddingBottom: space.s },
  title: { flex: 1 },
});
