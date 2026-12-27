import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { askedSure, type Sure } from "~/features/sure";
import { explain } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Notice } from "~/ui/States";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

export default function SureScreen() {
  const [ask] = useState(askedSure);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title={ask?.title ?? "Nothing to ask"} locked={busy}>
      {ask ? <Ask ask={ask} busy={busy} onBusy={setBusy} /> : <Notice title="This was already answered." />}
    </Sheet>
  );
}

function Ask({ ask, busy, onBusy }: { ask: Sure; busy: boolean; onBusy: (on: boolean) => void }) {
  const { close } = useSheet();
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    onBusy(true);
    setError(null);
    try {
      await ask.run();
      haptic.done();
      const said = ask.done;
      close(said ? () => toast(said) : undefined);
    } catch (e) {
      haptic.fix();
      setError(explain(e));
    } finally {
      onBusy(false);
    }
  };
  return (
    <View style={styles.body}>
      <Txt tone="soft">{ask.text}</Txt>
      <Txt as="small" accessibilityLiveRegion="assertive" style={styles.error}>
        {error ?? " "}
      </Txt>
      <Button label={ask.no} onPress={() => close()} disabled={busy} />
      <Button label={ask.yes} busyLabel={ask.busy} kind="danger" busy={busy} onPress={() => void go()} />
    </View>
  );
}

const styles = StyleSheet.create({ body: { paddingHorizontal: space.gutter, gap: space.s }, error: { color: color.actionPressed, minHeight: 20 } });
