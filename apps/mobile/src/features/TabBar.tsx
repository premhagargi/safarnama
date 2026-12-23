import type { BottomTabBarProps } from "expo-router/js-tabs";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, space } from "~/theme/tokens";
import { Icon, type IconName } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

const ICONS: Record<string, IconName> = { index: "compass", saved: "saved", trips: "ticket", account: "user" };

export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottom, space.s) }]} accessibilityRole="tablist">
      {state.routes.map((route, i) => {
        const here = state.index === i;
        const ink = here ? color.action : color.inkMuted;
        const title = descriptors[route.key]?.options.title ?? route.name;
        const press = () => {
          const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!here && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Press key={route.key} onPress={press} give={0.94} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: here }} style={styles.tab}>
            <Icon name={ICONS[route.name] ?? "compass"} size={24} color={ink} filled={here} />
            <Txt as="tab" style={{ color: ink }}>
              {title}
            </Txt>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: color.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, paddingTop: space.xs },
  tab: { flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 3 },
});
