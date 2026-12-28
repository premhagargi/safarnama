import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { leaveAccount } from "~/lib/leave";
import { useGuest } from "~/lib/session";
import { openPage } from "~/lib/openPage";
import { color, space, TAP } from "~/theme/tokens";
import { Button } from "~/ui/Button";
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

export default function AccountTab() {
  const { top } = useSafeAreaInsets();
  const room = useBarRoom();
  const guest = useGuest();
  const mine = (to: Href) => () => withGuest("account", () => router.push(to));
  const name = guest ? realName(guest.name, guest.email) : null;

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ paddingTop: top + space.l, paddingBottom: room }}>
      <StatusBar style="dark" />
      <View style={styles.head}>
        <Txt as="display" accessibilityRole="header">
          {name ?? "Account"}
        </Txt>
        {/* Holds its line while the phone's storage is read, so the rows below don't move. */}
        <Txt tone="muted">{guest === undefined ? " " : guest ? guest.email : "Sign in and your trips, passports and refunds are here, on any phone."}</Txt>
        {guest === null ? <Button label="Sign in" onPress={() => withGuest("account")} style={styles.sign} /> : null}
      </View>
      <View style={styles.rows}>
        <RowLink icon="user" title="Your details" detail="Name, home city, company for invoices" onPress={mine("/details")} />
        <RowLink icon="passport" title="People and passports" detail="Save them once, and booking fills itself in" onPress={mine("/people")} />
        <RowLink icon="bell" title="Notifications" detail="What we may tell this phone, and when" onPress={mine("/notifications")} />
        <RowLink icon="wallet" title="Wallet" detail="Travel credit and vouchers" onPress={mine("/wallet")} />
        <RowLink icon="members" title="The Club" detail="One trip, and you’re a member" onPress={() => router.push("/club")} />
        <RowLink icon="support" title="Help" detail="Ask us, call, or see our answers" onPress={() => router.push("/help")} />
        <RowLink icon="menu" title="Your bottom bar" detail="Pick what sits on it, and in what order" onPress={() => router.push("/bar")} />
      </View>
      <View style={styles.small}>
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
            style={styles.out}
          >
            <Txt as="label" tone="action">
              Sign out
            </Txt>
          </Press>
        ) : null}
        <View style={styles.links}>
          {LINKS.map(([label, path]) => (
            <Press key={path} onPress={page(path)} accessibilityRole="link" style={styles.link}>
              <Txt as="small" tone="muted" style={styles.under}>
                {label}
              </Txt>
            </Press>
          ))}
        </View>
        <Txt as="small" tone="muted" style={styles.version}>
          Version {Constants.expoConfig?.version}
        </Txt>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  head: { paddingHorizontal: space.gutter, gap: space.xs },
  sign: { marginTop: space.m },
  rows: { paddingHorizontal: space.gutter, paddingTop: space.l },
  small: { paddingHorizontal: space.gutter, paddingTop: space.s },
  out: { minHeight: TAP, justifyContent: "center", alignSelf: "flex-start" },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: space.gutter },
  link: { minHeight: TAP, justifyContent: "center" },
  under: { textDecorationLine: "underline" },
  version: {},
});
