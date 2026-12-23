import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { LOOKED_CONSENT } from "@/lib/push/rules";
import { saveChoice } from "~/features/notify/choices";
import { lookedAt } from "~/features/notify/looked";
import { turnOn } from "~/features/notify/notify";
import { explain } from "~/lib/api";
import { useTrip } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { savedStore } from "~/lib/saved";
import { splitName } from "~/lib/trips";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Sheet, useSheet } from "~/ui/Sheet";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

/** A yes to news about trips. It says exactly what they'd be agreeing to, and "No" is as easy as "Yes". */
export default function TripNewsScreen() {
  const { slug = "", dep } = useLocalSearchParams<{ slug: string; dep?: string }>();
  const [busy, setBusy] = useState(false);
  const trip = useTrip(slug);
  return (
    <Sheet title={trip ? `Want news of ${splitName(trip.name).place}?` : "Want news of your trips?"} locked={busy}>
      <Ask slug={slug} dep={dep} busy={busy} onBusy={setBusy} />
    </Sheet>
  );
}

function Ask({ slug, dep, busy, onBusy }: { slug: string; dep?: string; busy: boolean; onBusy: (on: boolean) => void }) {
  const { close } = useSheet();
  const [error, setError] = useState<string | null>(null);
  const yes = async () => {
    onBusy(true);
    setError(null);
    try {
      await saveChoice("looked", true);
      await lookedAt([slug, ...savedStore.get().filter((s) => s !== slug)].filter(Boolean).slice(0, 20), dep);
      const phone = await turnOn();
      haptic.done();
      close(() => toast(phone === "yes" ? "Done. Only when there’s real news." : "Saved. Your phone still has notifications off for us."));
    } catch (e) {
      haptic.fix();
      setError(explain(e));
    } finally {
      onBusy(false);
    }
  };
  return (
    <View style={styles.body}>
      <Txt tone="soft">{LOOKED_CONSENT}</Txt>
      <Txt as="small" accessibilityLiveRegion="assertive" style={styles.error}>
        {error ?? " "}
      </Txt>
      <Button label="Yes, tell me" busyLabel="Turning it on" busy={busy} onPress={() => void yes()} />
      <Button label="No, thanks" kind="quiet" disabled={busy} onPress={() => close()} />
    </View>
  );
}

const styles = StyleSheet.create({ body: { paddingHorizontal: space.gutter, gap: space.s }, error: { color: color.actionPressed, minHeight: 20 } });
