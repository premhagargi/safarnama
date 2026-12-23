import { StatusBar } from "expo-status-bar";
import { ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { signOut, useGuest } from "~/lib/session";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Notice } from "~/ui/States";
import { Txt } from "~/ui/Txt";
import { withGuest } from "../signin/ask";

export default function AccountTab() {
  const { top } = useSafeAreaInsets();
  const guest = useGuest();
  return (
    <ScrollView style={styles.page} contentContainerStyle={{ paddingTop: top + space.l }}>
      <StatusBar style="dark" />
      <Txt as="display" accessibilityRole="header" style={styles.title}>
        Account
      </Txt>
      {guest === undefined ? null : guest ? (
        <Notice title={guest.name ?? guest.email} text={guest.email}>
          <Button kind="quiet" label="Sign out" onPress={() => void signOut()} />
        </Notice>
      ) : (
        <Notice title="Your trips, in one place." text="Sign in to see your bookings, documents and refunds.">
          <Button label="Sign in" onPress={() => withGuest("account")} />
        </Notice>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.surface }, title: { paddingHorizontal: space.gutter } });
