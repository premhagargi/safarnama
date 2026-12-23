import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { REFUND_BANK_DAYS } from "@/lib/cancellation-policy";
import { api, ApiError, explain } from "~/lib/api";
import { call } from "~/lib/call";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Ghost, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";

type Quote = { allowed: false; reason: string; askTeam: boolean } | { allowed: true; paid: number; refund: number; deduction: number; percent: number; label: string; tripName: string };

export default function CancelScreen() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <Sheet title={done ? "Your trip is cancelled" : "Cancel this trip?"} locked={sending}>
      <Cancel number={number} onSending={setSending} onDone={() => setDone(true)} />
    </Sheet>
  );
}

/** Shows the exact refund first. Keeping the trip is the easy button; cancelling takes a second, plain one. */
function Cancel({ number, onSending, onDone }: { number: string; onSending: (on: boolean) => void; onDone: () => void }) {
  const { close } = useSheet();
  const client = useQueryClient();
  const path = `/api/user/bookings/${encodeURIComponent(number)}/cancel`;
  const quote = useQuery({ queryKey: ["mine", "cancel", number], queryFn: ({ signal }) => api<Quote>(path, { signal }), staleTime: 0, gcTime: 0 });
  const [key] = useState(() => Crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refunded, setRefunded] = useState<number | null>(null);
  const q = quote.data;

  if (refunded !== null)
    return (
      <View style={styles.body}>
        <Txt tone="soft">{refunded > 0 ? `${rupees(refunded)} is on its way back to how you paid. Banks take ${REFUND_BANK_DAYS}. We’ve emailed you the details.` : "There was nothing to refund. We’ve emailed you the details."}</Txt>
        <Button label="Done" onPress={() => close()} />
      </View>
    );
  if (quote.isError) return <Trouble title="We couldn’t work out your refund." text={`${explain(quote.error)} Nothing has been cancelled.`} onRetry={() => void quote.refetch()} busy={quote.isFetching} />;
  if (!q)
    return (
      <View style={styles.body} accessible accessibilityRole="progressbar" accessibilityLabel="Working out your refund">
        <Ghost style={{ height: 132, borderRadius: radius.panel }} />
        <Ghost style={{ height: 54, borderRadius: radius.pill }} />
        <Ghost style={{ height: 54, borderRadius: radius.pill }} />
      </View>
    );
  if (!q.allowed)
    return (
      <View style={styles.body}>
        <Txt tone="soft">{q.reason}</Txt>
        {q.askTeam ? <Button label="Call us" onPress={() => void call()} /> : null}
        <Button label="Keep my trip" kind="quiet" onPress={() => close()} />
      </View>
    );

  const cancel = async () => {
    setBusy(true);
    onSending(true);
    setError(null);
    try {
      const r = await api<{ refund: number }>(path, { body: { expectedRefund: q.refund }, idempotencyKey: `${key}-${q.refund}`, timeoutMs: 60_000 });
      haptic.done();
      setRefunded(r.refund);
      onDone();
      await client.invalidateQueries({ queryKey: ["mine"], refetchType: "active" });
      await client.invalidateQueries({ queryKey: ["live"] });
    } catch (e) {
      haptic.fix();
      setError(e instanceof ApiError && e.code === "QUOTE_CHANGED" ? "The refund changed since you opened this. Here’s the new amount." : `${explain(e)} Nothing has been cancelled yet.`);
      void quote.refetch();
    } finally {
      setBusy(false);
      onSending(false);
    }
  };

  return (
    <View style={styles.body}>
      <View style={styles.back}>
        <Txt as="small" tone="soft">
          You get back
        </Txt>
        <Txt as="display">{rupees(q.refund)}</Txt>
        <Txt as="small" tone="soft">
          {q.paid > 0 ? `of the ${rupees(q.paid)} you paid. ${q.label}.` : "You haven’t paid anything for this booking."}
        </Txt>
      </View>
      <Txt as="small" accessibilityLiveRegion="assertive" style={styles.error}>
        {error ?? "Your seats go back on sale straight away, and we can’t undo it."}
      </Txt>
      <Button label="Keep my trip" onPress={() => close()} disabled={busy} />
      <Button label={q.refund > 0 ? `Cancel and get ${rupees(q.refund)} back` : "Cancel this trip"} busyLabel="Cancelling your trip" kind="danger" busy={busy} onPress={() => void cancel()} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, gap: space.m },
  back: { padding: space.gutter, borderRadius: radius.panel, backgroundColor: color.sunk, gap: 2 },
  error: { minHeight: 40, color: color.inkSoft },
});
