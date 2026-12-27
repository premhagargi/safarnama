import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOut, ReduceMotion } from "react-native-reanimated";
import { haptic } from "~/lib/haptics";
import { report } from "~/lib/report";
import { createStore } from "~/lib/store";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";
import { allowedStore, turnOn } from "./notify";

/** "Not now" is an answer. After it, this is only in Account. */
export const declinedStore = createStore(false, { key: "oxd.notify.declined", read: (raw) => raw === true });

/** Ours first, in words, on a trip they've booked. The phone's own question comes only after a yes. */
export function AskCard({ what }: { /** What this trip will need, in a few words. */ what: string }) {
  const state = allowedStore.useValue();
  const declined = declinedStore.useValue();
  const [busy, setBusy] = useState(false);
  if (state !== "ask" || declined) return null;
  const yes = async () => {
    setBusy(true);
    try {
      const now = await turnOn();
      if (now === "yes") {
        haptic.done();
        toast("Done. We’ll tell you when it matters.");
      } else declinedStore.set(true);
    } catch (e) {
      report(e, { where: "notify.ask" });
      haptic.fix();
      toast("Your phone didn’t answer. You can turn these on in Account, under Notifications.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Animated.View exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)} style={styles.card}>
      <View style={styles.words}>
        <Txt as="heading" accessibilityRole="header">
          Shall we tell you when something needs you?
        </Txt>
        <Txt tone="soft">{what} Nothing at night, and you choose what in Account.</Txt>
      </View>
      <View style={styles.acts}>
        <Button label="Yes, tell me" busyLabel="Asking your phone" busy={busy} onPress={() => void yes()} />
        <Button label="Not now" kind="quiet" disabled={busy} onPress={() => declinedStore.set(true)} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: space.gutter, marginTop: space.m, padding: space.gutter, gap: space.l, borderRadius: radius.panel, borderWidth: 1, borderColor: color.line },
  words: { gap: space.xs },
  acts: { gap: space.s },
});
