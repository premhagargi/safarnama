import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Wrong } from "~/features/ask/rules";
import { withGuest } from "~/features/signin/ask";
import { lookupProblem, refundOf, statusOf, tidyNumber, type Found } from "~/features/status/rules";
import { api, explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { copyText } from "~/lib/copy";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Say } from "~/ui/Say";
import { Txt } from "~/ui/Txt";

/** Where a booking or its refund stands, without signing in. */
export default function StatusScreen() {
  const { bottom } = useSafeAreaInsets();
  const [number, setNumber] = useState("");
  const [who, setWho] = useState("");
  const [wrong, setWrong] = useState<Wrong | null>(null);
  const look = useMutation({
    mutationFn: () => api<{ booking: Found }>("/api/support/booking-status", { body: { bookingNumber: tidyNumber(number), identifier: who.trim() }, anonymous: true }).then((r) => r.booking),
    onSuccess: () => haptic.done(),
    onError: () => haptic.fix(),
  });
  const typed = (set: (v: string) => void) => (v: string) => {
    set(v);
    setWrong(null);
    // What's under the form always belongs to what is in it.
    if (look.data || look.error) look.reset();
  };
  const go = () => {
    const problem = lookupProblem(number, who);
    setWrong(problem);
    if (problem) return haptic.fix();
    look.mutate();
  };
  const error = (f: string) => (wrong?.field === f ? wrong.text : null);
  return (
    <Page title="Check a booking" onBack={goBack("/help")}>
      <KeyboardAwareScrollView bottomOffset={96} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}>
        <Txt tone="soft">See where a booking or a refund stands. Both of these are in your confirmation email.</Txt>
        <Field label="Booking number" value={number} onChangeText={typed(setNumber)} error={error("number")} placeholder="OXD-BK-2026-104823" autoCapitalize="characters" autoCorrect={false} autoComplete="off" returnKeyType="next" maxLength={30} editable={!look.isPending} />
        <Field label="Email or phone you booked with" value={who} onChangeText={typed(setWho)} error={error("who")} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" returnKeyType="go" onSubmitEditing={go} maxLength={160} editable={!look.isPending} />
        <View>
          <Button label="Check it" busyLabel="Checking" busy={look.isPending} onPress={go} />
          <Say text={look.error ? explain(look.error) : null} />
        </View>
        {look.data ? <Result booking={look.data} /> : null}
      </KeyboardAwareScrollView>
    </Page>
  );
}

const MOOD = { ok: color.sage, wait: color.honey, over: color.sunk } as const;

function Result({ booking: b }: { booking: Found }) {
  const status = statusOf(b.status);
  const r = b.refund;
  return (
    <Animated.View entering={FadeInDown.duration(260)} accessibilityLiveRegion="polite" style={styles.card}>
      <View style={[styles.top, { backgroundColor: MOOD[status.mood] }]}>
        <Txt as="title">{status.text}</Txt>
        <Txt as="small" tone="soft">
          {b.package.name}
        </Txt>
      </View>
      <View style={styles.lines}>
        <Line k="Booked by" v={b.leadName} />
        <Line k="People" v={String(b.travellers)} />
        <Line k="Booking total" v={rupees(b.financials.totalAmount)} />
        {r ? (
          <>
            <View style={styles.rule} />
            <Line k={`Refund ${r.refundNumber}`} v={refundOf(r.status)} />
            <Line k="Coming back to you" v={rupees(r.amount)} />
            {r.deductionAmount > 0 ? <Line k="Cancellation fee kept" v={rupees(r.deductionAmount)} /> : null}
            {r.arn ? (
              <Press onPress={() => copyText(r.arn ?? "", "Bank reference")} accessibilityLabel={`Bank reference ${r.arn}. Copy it`} style={styles.copy}>
                <Txt as="small" tone="muted" style={styles.fill}>
                  Bank reference
                </Txt>
                <Txt as="label">{r.arn}</Txt>
                <Icon name="copy" size={16} color={color.inkMuted} />
              </Press>
            ) : null}
            {r.bankGuidance ? (
              <Txt as="small" tone="soft">
                {r.bankGuidance}
              </Txt>
            ) : null}
          </>
        ) : (
          <Txt as="small" tone="muted">
            {b.status === "CANCELLED" || b.status === "EXPIRED" ? "No refund is on file. If you paid for this booking, write to us." : "Nothing has been cancelled or refunded."}
          </Txt>
        )}
        <Button label="Ask us about this booking" kind="quiet" onPress={() => withGuest("help", () => router.push({ pathname: "/help/new", params: { booking: b.bookingNumber } }))} />
      </View>
    </Animated.View>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.line} accessible accessibilityLabel={`${k}: ${v}`}>
      <Txt as="small" tone="muted" style={styles.fill}>
        {k}
      </Txt>
      <Txt as="label">{v}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.xs, gap: space.l },
  fill: { flex: 1 },
  card: { borderRadius: radius.panel, borderWidth: 1, borderColor: color.line, backgroundColor: "#ffffff", overflow: "hidden" },
  top: { padding: space.gutter, gap: 2 },
  lines: { padding: space.gutter, gap: space.m },
  line: { flexDirection: "row", gap: space.m, alignItems: "baseline" },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: color.line },
  copy: { flexDirection: "row", alignItems: "center", gap: space.s, minHeight: TAP, marginVertical: -space.s },
});
