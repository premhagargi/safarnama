import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DEFAULTS, LOOKED_CONSENT, type Kind } from "@/lib/push/rules";
import { useChoices, useSwitch } from "~/features/notify/choices";
import { lookedAt } from "~/features/notify/looked";
import { allowedStore, turnOn } from "~/features/notify/notify";
import { openPhoneSettings } from "~/features/notify/phone";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { haptic } from "~/lib/haptics";
import { report } from "~/lib/report";
import { savedStore } from "~/lib/saved";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Page } from "~/ui/Page";
import { Ghost, Trouble } from "~/ui/States";
import { Switch } from "~/ui/Switch";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

const NEEDED: { kind: Kind; title: string; detail: string }[] = [
  { kind: "bookings", title: "Your bookings", detail: "Confirmed, changed or cancelled" },
  { kind: "refunds", title: "Refunds", detail: "When it’s sent, and when it’s through" },
  { kind: "documents", title: "Passports and visas", detail: "What’s still missing, sent back or approved" },
  { kind: "travel", title: "Leaving, and each day of the trip", detail: "The day before you set off, then each evening for the next day" },
  { kind: "help", title: "Replies from us", detail: "When we answer something you asked" },
];

export default function NotificationsScreen() {
  const { bottom } = useSafeAreaInsets();
  const phone = allowedStore.useValue();
  const choices = useChoices();
  const flip = useSwitch();
  const now = choices.data ?? DEFAULTS;
  const set = (kind: Kind) => (on: boolean) =>
    flip.mutate(
      { kind, on },
      {
        onSuccess: () => {
          if (kind === "looked" && on && savedStore.get().length > 0) void lookedAt(savedStore.get().slice(0, 20));
        },
      }
    );
  return (
    <Page title="Notifications" onBack={goBack("/account")}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + space.xl }}>
        {phone === "ask" || phone === "blocked" ? (
          <View style={styles.off}>
            <Txt as="heading" accessibilityRole="header">
              This phone isn’t showing them yet
            </Txt>
            <Txt tone="soft">{phone === "ask" ? "Turn them on, then choose what we may send below." : "They’re switched off for One X Destiny in your phone’s settings."}</Txt>
            {phone === "ask" ? <TurnOn /> : <Button label="Open phone settings" onPress={() => void openPhoneSettings().catch(() => toast("We couldn’t open your settings. Open them yourself and find One X Destiny."))} style={styles.on} />}
          </View>
        ) : null}
        {choices.isError && !choices.data ? (
          <Trouble title="We couldn’t load your choices." text={explain(choices.error)} onRetry={() => void choices.refetch()} busy={choices.isFetching} />
        ) : choices.isPending ? (
          <View style={styles.rows} accessible accessibilityRole="progressbar" accessibilityLabel="Loading your choices">
            {NEEDED.map((k) => (
              <Ghost key={k.kind} style={styles.ghost} />
            ))}
          </View>
        ) : (
          <>
            <View style={styles.rows}>
              {NEEDED.map((k, i) => (
                <Switch key={k.kind} title={k.title} detail={k.detail} on={now[k.kind]} onChange={set(k.kind)} last={i === NEEDED.length - 1} />
              ))}
            </View>
            <View style={styles.news}>
              <Switch title="Trips you looked at" detail="Real news only, once a week at most" on={now.looked} onChange={set("looked")} last />
              <Txt as="small" tone="soft">
                {LOOKED_CONSENT}
              </Txt>
            </View>
            <Txt as="small" tone="muted" style={styles.quiet}>
              From 9 at night to 9 in the morning we stay quiet. If you’ve asked us something, the answer still arrives, without a sound.
            </Txt>
          </>
        )}
      </ScrollView>
    </Page>
  );
}

/** The phone's own question, with an answer either way. */
function TurnOn() {
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true);
    try {
      if ((await turnOn()) === "yes") {
        haptic.done();
        toast("Notifications are on for this phone");
      }
    } catch (e) {
      report(e, { where: "notify.turnOn" });
      haptic.fix();
      toast("Your phone didn’t answer. Try again, or turn them on in your phone’s settings.");
    } finally {
      setBusy(false);
    }
  };
  return <Button label="Turn on" busyLabel="Asking your phone" busy={busy} onPress={() => void ask()} style={styles.on} />;
}

const styles = StyleSheet.create({
  off: { marginHorizontal: space.m, marginBottom: space.s, padding: space.gutter, gap: space.xs, borderRadius: radius.panel, backgroundColor: color.honey },
  on: { marginTop: space.m },
  rows: { paddingHorizontal: space.gutter },
  ghost: { height: 52, borderRadius: 14, marginVertical: 8 },
  news: { marginHorizontal: space.m, marginTop: space.l, paddingHorizontal: space.s + 2, paddingBottom: space.gutter, paddingTop: space.xs, gap: space.xs, borderRadius: radius.panel, backgroundColor: color.sunk },
  quiet: { paddingHorizontal: space.gutter, paddingTop: space.gutter },
});
