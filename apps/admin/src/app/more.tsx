import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_GROUPS } from "@/components/admin/shell/nav";
import { useStore } from "~/lib/store";
import { Group, Row } from "~/ui/Row";
import { TopBar } from "~/ui/TopBar";
import { usePalette } from "~/ui/theme";

/** Every CRM page, grouped as in the CRM's own menu, plus the app's settings. */
export default function More() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const counts = useStore((s) => s.counts);
  return (
    <View style={[styles.fill, { backgroundColor: p.canvas }]}>
      <TopBar title="All pages" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Group title="This app">
          <Row icon="smartphone" label="App settings" detail="Bottom bar, appearance, your account" onPress={() => router.push("/settings")} last />
        </Group>
        {NAV_GROUPS.map((g) => (
          <Group key={g.label} title={g.label}>
            {g.items.map((item, i) => (
              <Row
                key={item.href}
                icon={item.icon}
                label={item.href === "/admin/settings" ? "CRM settings" : item.label}
                count={counts[item.href]}
                onPress={() => router.push({ pathname: "/page", params: { path: item.href } })}
                last={i === g.items.length - 1}
              />
            ))}
          </Group>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, width: "100%", maxWidth: 640, alignSelf: "center" },
});
