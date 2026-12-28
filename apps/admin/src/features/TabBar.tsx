import * as Haptics from "expo-haptics";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeIn, LinearTransition, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_ITEMS, SHORT_LABEL } from "@/components/admin/shell/nav";
import { Icon } from "~/ui/Icon";
import { font, usePalette } from "~/ui/theme";

export const BAR_HEIGHT = 60;
export const BAR_GAP = 10;

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const grow = LinearTransition.duration(300).easing(ease);

export function barRoom(bottomInset: number) {
  return BAR_HEIGHT + BAR_GAP + bottomInset + 16;
}

export function tap() {
  if (Platform.OS !== "web") void Haptics.selectionAsync().catch(() => {});
}

/**
 * The floating pill: the four pages chosen in Settings, the current one wide
 * enough to show its name, and More in its own circle beside it. The page
 * scrolls underneath and around it. It slides away while a sheet is open.
 */
export function TabBar({
  tabs,
  active,
  counts,
  hidden,
  onSelect,
  onMore,
}: {
  tabs: string[];
  active: string;
  counts: Record<string, number>;
  hidden: boolean;
  onSelect: (href: string) => void;
  onMore: () => void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const away = useAnimatedStyle(() => ({
    transform: [{ translateY: withTiming(hidden ? BAR_HEIGHT + BAR_GAP + insets.bottom + 24 : 0, { duration: 260, easing: ease }) }],
    opacity: withTiming(hidden ? 0 : 1, { duration: 200 }),
  }));
  const shadow = {
    shadowColor: "#000",
    shadowOpacity: p.dark ? 0.5 : 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  };

  return (
    <Animated.View
      pointerEvents={hidden ? "none" : "box-none"}
      style={[styles.wrap, { paddingBottom: BAR_GAP + insets.bottom }, away]}
    >
      <View style={styles.row}>
        <View style={[styles.pill, shadow, { backgroundColor: p.raised, borderColor: p.line }]} accessibilityRole="tablist">
          {tabs.map((href) => {
            const item = NAV_ITEMS.find((i) => i.href === href);
            if (!item) return null;
            const on = href === active;
            const count = counts[href] ?? 0;
            return (
              <Animated.View key={href} layout={grow} style={[styles.slot, on ? styles.slotOn : null]}>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={count > 0 ? `${item.label}, ${count} waiting` : item.label}
                  onPress={() => {
                    tap();
                    onSelect(href);
                  }}
                  style={({ pressed }) => [
                    styles.tab,
                    { backgroundColor: on ? p.sunken : "transparent", transform: [{ scale: pressed ? 0.94 : 1 }] },
                  ]}
                >
                  <View>
                    <Icon name={item.icon} size={22} filled={on} color={on ? p.accent : p.muted} />
                    {count > 0 && (
                      <View style={[styles.badge, { backgroundColor: p.accent, borderColor: p.raised }]}>
                        <Text style={styles.badgeText}>{count > 99 ? "99+" : count}</Text>
                      </View>
                    )}
                  </View>
                  {on && (
                    <Animated.Text entering={FadeIn.delay(90).duration(180)} numberOfLines={1} style={[styles.label, { color: p.ink }]}>
                      {SHORT_LABEL[href] ?? item.label}
                    </Animated.Text>
                  )}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More pages"
          onPress={() => {
            tap();
            onMore();
          }}
          style={({ pressed }) => [
            styles.more,
            shadow,
            { backgroundColor: p.raised, borderColor: p.line, transform: [{ scale: pressed ? 0.94 : 1 }] },
          ]}
        >
          <Icon name="apps" size={22} color={p.inkSoft} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, width: "100%", maxWidth: 480, alignSelf: "center" },
  pill: {
    flex: 1,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 6,
    flexDirection: "row",
    alignItems: "center",
  },
  slot: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  slotOn: { flexGrow: 2.4 },
  tab: { height: 48, borderRadius: 24, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 10 },
  label: { fontFamily: font.semibold, fontSize: 13, flexShrink: 1 },
  badge: {
    position: "absolute",
    top: -7,
    right: -11,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontFamily: font.semibold, fontSize: 10, lineHeight: 12 },
  more: {
    width: BAR_HEIGHT,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});
