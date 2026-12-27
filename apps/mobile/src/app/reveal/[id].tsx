import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { ProofBody } from "~/features/account/ProofBody";
import { useProof } from "~/features/account/useProof";
import { usePeople } from "~/features/people/data";
import { api } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Sheet, useSheet } from "~/ui/Sheet";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

const SHOWN_FOR = 30;

export default function RevealScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rows } = usePeople();
  const called = rows?.find((p) => p.id === id)?.fullName.split(" ")[0];
  return (
    <Sheet title={called ? `${called}’s passport number` : "Passport number"}>
      <Reveal id={id} />
    </Sheet>
  );
}

/** Shows the number for half a minute, then puts it away. Leaving the app puts it away at once. */
function Reveal({ id }: { id: string }) {
  const { close } = useSheet();
  const [number, setNumber] = useState<string | null>(null);
  const [until, setUntil] = useState(0);
  const [left, setLeft] = useState(SHOWN_FOR);
  const proof = useProof(async (body) => {
    const r = await api<{ number: string }>(`/api/user/passports/${id}/reveal`, { body, timeoutMs: 30_000 });
    haptic.done();
    setUntil(Date.now() + SHOWN_FOR * 1000);
    setNumber(r.number);
  });

  useEffect(() => {
    if (!number) return;
    const timer = setInterval(() => {
      const s = Math.ceil((until - Date.now()) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0) close();
    }, 500);
    const sub = AppState.addEventListener("change", (s) => s !== "active" && close());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [number, until, close]);

  if (!number) return <ProofBody proof={proof} working="Opening it" text="Full numbers stay hidden, even on a phone that’s signed in." />;
  return (
    <View style={styles.body}>
      <View style={styles.box}>
        <Txt as="display" selectable style={styles.number}>
          {number}
        </Txt>
        <Txt as="small" tone="soft" style={styles.clock}>
          Hides in {left} seconds
        </Txt>
      </View>
      <Button
        label="Copy"
        kind="quiet"
        onPress={() =>
          void Clipboard.setStringAsync(number)
            .then(() => {
              haptic.tick();
              toast("Passport number copied");
            })
            .catch(() => toast("We couldn’t copy it. Press and hold the number to copy it yourself."))
        }
      />
      <Button label="Hide it now" onPress={() => close()} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, gap: space.m },
  box: { padding: space.gutter, borderRadius: radius.panel, backgroundColor: color.sunk, alignItems: "center", gap: space.xs },
  number: { letterSpacing: 2, fontVariant: ["tabular-nums"] },
  clock: { fontVariant: ["tabular-nums"] },
});
