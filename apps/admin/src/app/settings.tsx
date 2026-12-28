import Constants from "expo-constants";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_GROUPS, NAV_ITEMS, SHORT_LABEL } from "@/components/admin/shell/nav";
import { js, parseMessage } from "~/lib/bridge";
import { CRM_URL } from "~/lib/config";
import { BAR_SLOTS, DEFAULT_BAR, getState, saveBar, setState, useStore } from "~/lib/store";
import { tap } from "~/features/TabBar";
import { CrmView, type CrmViewHandle } from "~/ui/CrmView";
import { Icon } from "~/ui/Icon";
import { Group, Row } from "~/ui/Row";
import { TopBar } from "~/ui/TopBar";
import { font, usePalette, type Palette } from "~/ui/theme";

const move = LinearTransition.duration(260);

/** The app's own settings: the bottom bar's pages and order, light or dark, and the account. */
export default function Settings() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const bar = useStore((s) => s.bar);
  const theme = useStore((s) => s.theme);
  const session = useStore((s) => s.session);
  const helper = useRef<CrmViewHandle>(null);
  const [signingOut, setSigningOut] = useState(false);
  const full = bar.length >= BAR_SLOTS;
  const isDefault = bar.join() === DEFAULT_BAR.join();

  const save = (next: string[]) => {
    tap();
    void saveBar(next).then((ok) => {
      if (!ok) Alert.alert("Couldn't save", "The bar changed for now, but the phone didn't keep it. It may be out of space.");
    });
  };
  const swap = (i: number, by: -1 | 1) => {
    const next = [...bar];
    const [x] = next.splice(i, 1);
    next.splice(i + by, 0, x);
    save(next);
  };

  const setTheme = (t: "light" | "dark") => {
    tap();
    setState({ theme: t });
    // Every CRM page keeps the choice; this one tells it.
    helper.current?.inject(js.setTheme(t));
  };

  const signOut = () => {
    const go = () => {
      setSigningOut(true);
      helper.current?.inject(js.signOut);
      setTimeout(() => finishSignOut(), 6000);
    };
    if (Platform.OS === "web") go();
    else Alert.alert("Sign out of the CRM?", "You'll need your password to sign in again.", [{ text: "Cancel", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: go }]);
  };
  const finishSignOut = () => {
    if (getState().session.state === "out" && !signingOut) return;
    setSigningOut(false);
    setState({ session: { state: "out" }, counts: {}, overlay: false, generation: getState().generation + 1 });
    router.replace("/sign-in");
  };

  return (
    <View style={[styles.fill, { backgroundColor: p.canvas }]}>
      <View style={styles.helper} pointerEvents="none">
        <CrmView
          ref={helper}
          path="/robots.txt"
          bottomInset={0}
          helper
          onPageMessage={(raw) => {
            if (parseMessage(raw)?.type === "signed-out") finishSignOut();
          }}
        />
      </View>
      <TopBar title="App settings" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}>
        <Group
          title="Bottom bar"
          footer={`${BAR_SLOTS} pages, in this order. All pages is always at the end.`}
        >
          {bar.map((href, i) => {
            const item = NAV_ITEMS.find((n) => n.href === href)!;
            return (
              <Animated.View key={href} layout={move} entering={FadeIn.duration(180)}>
                <Row
                  icon={item.icon}
                  label={item.label}
                  detail={SHORT_LABEL[href] ? `Shows as ${SHORT_LABEL[href]}` : undefined}
                  last={i === bar.length - 1}
                  right={
                    <View style={styles.tools}>
                      <Tool p={p} icon="arrowUp" label={`Move ${item.label} up`} disabled={i === 0} onPress={() => swap(i, -1)} />
                      <Tool p={p} icon="arrowDown" label={`Move ${item.label} down`} disabled={i === bar.length - 1} onPress={() => swap(i, 1)} />
                      <Tool p={p} icon="close" label={`Take ${item.label} out of the bar`} disabled={bar.length === 1} onPress={() => save(bar.filter((h) => h !== href))} />
                    </View>
                  }
                />
              </Animated.View>
            );
          })}
        </Group>

        <Text style={[styles.addTitle, { color: p.ink }]}>Add a page</Text>
        <Text style={[styles.addHint, { color: p.muted }]}>
          {full ? `The bar holds ${BAR_SLOTS}. Take one out to add another.` : `${BAR_SLOTS - bar.length} free.`}
        </Text>
        {NAV_GROUPS.map((g) => (
          <View key={g.label} style={styles.chipGroup}>
            <Text style={[styles.chipGroupTitle, { color: p.muted }]}>{g.label}</Text>
            <View style={styles.chips}>
              {g.items.map((item) => {
                const on = bar.includes(item.href);
                const disabled = !on && full;
                return (
                  <Pressable
                    key={item.href}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled }}
                    onPress={() => (on ? bar.length > 1 && save(bar.filter((h) => h !== item.href)) : save([...bar, item.href]))}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        borderColor: on ? p.accent : p.line,
                        backgroundColor: on ? p.accentSoft : p.surface,
                        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Icon name={on ? "check" : item.icon} size={16} color={on ? p.accent : p.muted} />
                    <Text style={[styles.chipText, { color: p.ink, fontFamily: on ? font.semibold : font.regular }]}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {!isDefault && (
          <Pressable onPress={() => save(DEFAULT_BAR)} accessibilityRole="button" style={styles.reset}>
            <Text style={[styles.resetText, { color: p.accent }]}>Reset to Home, Bookings, Customers, Support</Text>
          </Pressable>
        )}

        <Group title="Appearance">
          <View style={styles.segmentWrap}>
            <View style={[styles.segment, { backgroundColor: p.sunken }]}>
              {(["light", "dark"] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setTheme(t)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: theme === t }}
                  style={[styles.segmentItem, theme === t && { backgroundColor: p.raised, ...shadow(p) }]}
                >
                  <Icon name={t === "light" ? "sun" : "moon"} size={17} color={theme === t ? p.ink : p.muted} />
                  <Text style={[styles.segmentText, { color: theme === t ? p.ink : p.muted }]}>{t === "light" ? "Light" : "Dark"}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Group>

        <Group title="Account">
          <Row
            icon="user"
            label={session.state === "in" ? session.email : "Not signed in"}
            detail={session.state === "in" ? (session.role === "SUPER_ADMIN" ? "Super admin" : "Admin") : undefined}
          />
          <Row
            icon="logout"
            label="Sign out"
            tone="danger"
            onPress={signingOut ? undefined : signOut}
            right={signingOut ? <ActivityIndicator size="small" color={p.danger} /> : undefined}
            last
          />
        </Group>

        <Group title="About" footer={`Version ${Constants.expoConfig?.version ?? "0.1.0"}`}>
          <Row icon="external" label="Open the CRM in the browser" detail={CRM_URL.replace(/^https?:\/\//, "") || "This site"} onPress={() => void Linking.openURL(`${CRM_URL}/admin/`)} last />
        </Group>
      </ScrollView>
    </View>
  );
}

function shadow(p: Palette) {
  return { shadowColor: "#000", shadowOpacity: p.dark ? 0.4 : 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 };
}

function Tool({ p, icon, label, disabled, onPress }: { p: Palette; icon: "arrowUp" | "arrowDown" | "close"; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={2}
      style={({ pressed }) => [styles.tool, { opacity: disabled ? 0.3 : 1, backgroundColor: pressed ? p.sunken : "transparent" }]}
    >
      <Icon name={icon} size={18} color={p.inkSoft} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  helper: { position: "absolute", width: 1, height: 1, opacity: 0, left: -10, top: -10 },
  content: { paddingHorizontal: 16, paddingTop: 4, width: "100%", maxWidth: 640, alignSelf: "center" },
  tools: { flexDirection: "row", alignItems: "center" },
  tool: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  addTitle: { fontFamily: font.semibold, fontSize: 15, marginTop: 24, marginLeft: 6 },
  addHint: { fontFamily: font.regular, fontSize: 13, marginTop: 2, marginLeft: 6 },
  chipGroup: { marginTop: 14 },
  chipGroupTitle: { fontFamily: font.medium, fontSize: 11.5, letterSpacing: 0.8, textTransform: "uppercase", marginLeft: 6, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { height: 38, borderRadius: 19, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontSize: 14 },
  reset: { marginTop: 14, marginLeft: 6, paddingVertical: 8 },
  resetText: { fontFamily: font.medium, fontSize: 14 },
  segmentWrap: { padding: 8 },
  segment: { flexDirection: "row", borderRadius: 12, padding: 3 },
  segmentItem: { flex: 1, height: 40, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  segmentText: { fontFamily: font.medium, fontSize: 14 },
});
