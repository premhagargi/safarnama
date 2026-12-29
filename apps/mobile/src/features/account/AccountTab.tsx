import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { leaveAccount } from "~/lib/leave";
import { useGuest } from "~/lib/session";
import { openPage } from "~/lib/openPage";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { RowLink } from "~/ui/RowLink";
import { Txt } from "~/ui/Txt";
import { useBarRoom } from "../bar/room";
import { realName } from "./profile";
import { withGuest } from "../signin/ask";
import { sure } from "../sure";

const LINKS = [
  ["Cancellation policy", "policies/cancellation"],
  ["Privacy", "privacy"],
  ["Terms", "terms"],
] as const;

const page = (path: string) => () => void openPage(path);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

/** A short label over a group of rows: what the rows are about, nothing more. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Txt as="kicker" tone="muted" accessibilityRole="header" style={styles.kicker}>
        {label}
      </Txt>
      <View>{children}</View>
    </View>
  );
}

export default function AccountTab() {
  const { top } = useSafeAreaInsets();
  const room = useBarRoom();
  const guest = useGuest();
  const mine = (to: Href) => () => withGuest("account", () => router.push(to));
  const name = guest ? realName(guest.name, guest.email) : null;

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ paddingTop: top + space.l, paddingBottom: room }}>
      <StatusBar style="dark" />
      <Txt as="display" accessibilityRole="header" style={styles.title}>
        Account
      </Txt>

      {/* Holds its height while the phone's storage is read, so nothing below moves. */}
      {guest === undefined ? (
        <View style={[styles.card, styles.waiting]} />
      ) : guest ? (
        <Press onPress={mine("/details")} give={0.985} accessibilityLabel={`${name ?? guest.email}. ${guest.email}. Your details`} style={styles.card}>
          <View style={styles.mono} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Txt as="title" tone="cream">
              {initials(name ?? guest.email) || "·"}
            </Txt>
          </View>
          <View style={styles.who}>
            <Txt as="title" numberOfLines={1}>
              {name ?? "Your account"}
            </Txt>
            <Txt as="small" tone="muted" numberOfLines={1}>
              {guest.email}
            </Txt>
          </View>
          <Icon name="chevronRight" size={16} color={color.inkMuted} />
        </Press>
      ) : (
        <View style={[styles.card, styles.out]}>
          <Txt as="heading">Your trips, passports and refunds, on any phone.</Txt>
          <Button label="Sign in" onPress={() => withGuest("account")} />
        </View>
      )}

      <Group label="Travel">
        <RowLink icon="passport" title="People and passports" onPress={mine("/people")} />
        <RowLink icon="wallet" title="Wallet" onPress={mine("/wallet")} />
        <RowLink icon="members" title="The Club" onPress={() => router.push("/club")} />
      </Group>

      <Group label="This phone">
        <RowLink icon="bell" title="Notifications" onPress={mine("/notifications")} />
        <RowLink icon="menu" title="Your bottom bar" onPress={() => router.push("/bar")} />
      </Group>

      <Group label="Support">
        <RowLink icon="support" title="Help" onPress={() => router.push("/help")} />
      </Group>

      <View style={styles.foot}>
        {guest ? (
          <Press
            onPress={() =>
              sure({
                title: "Sign out?",
                text: "Your trips and saved passports stay on your account. They’re just not on this phone until you sign in again.",
                yes: "Sign out",
                busy: "Signing out",
                no: "Stay signed in",
                done: "You’re signed out",
                run: leaveAccount,
              })
            }
            style={styles.tap}
          >
            <Txt as="label" style={styles.under}>
              Sign out
            </Txt>
          </Press>
        ) : null}
        <View style={styles.links}>
          {LINKS.map(([label, path]) => (
            <Press key={path} onPress={page(path)} accessibilityRole="link" style={styles.tap}>
              <Txt as="small" tone="muted" style={styles.under}>
                {label}
              </Txt>
            </Press>
          ))}
        </View>
        <Txt as="small" tone="muted">
          Version {Constants.expoConfig?.version}
        </Txt>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  title: { paddingHorizontal: space.gutter, paddingBottom: space.l },
  card: { marginHorizontal: space.gutter, flexDirection: "row", alignItems: "center", gap: space.l, padding: space.l, borderRadius: radius.panel, backgroundColor: "#ffffff", borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, boxShadow: "0 6px 18px -10px rgba(28, 27, 33, 0.22)" },
  waiting: { height: 88 },
  out: { flexDirection: "column", alignItems: "stretch", gap: space.l },
  mono: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.ink, alignItems: "center", justifyContent: "center" },
  who: { flex: 1, minWidth: 0, gap: 2 },
  group: { paddingHorizontal: space.gutter, paddingTop: space.xl },
  kicker: { textTransform: "uppercase", paddingBottom: space.xs },
  foot: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.xs },
  tap: { minHeight: TAP, justifyContent: "center", alignSelf: "flex-start" },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: space.gutter },
  under: { textDecorationLine: "underline" },
});
