import * as Crypto from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { placeOf, useBookings } from "~/features/booked/bookings";
import { ABOUT } from "~/features/help/data";
import { withGuest } from "~/features/signin/ask";
import { api, explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { call } from "~/lib/call";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { queryClient } from "~/lib/query";
import { useGuest } from "~/lib/session";
import { splitName } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Page } from "~/ui/Page";
import { Pills } from "~/ui/Pills";
import { Press } from "~/ui/Press";
import { Notice } from "~/ui/States";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

type About = (typeof ABOUT)[number]["value"];

export default function AskScreen() {
  const { booking: from } = useLocalSearchParams<{ booking?: string }>();
  const { bottom } = useSafeAreaInsets();
  const guest = useGuest();
  const { data } = useCatalogue();
  const bookings = useBookings();
  const back = goBack("/help");
  const [about, setAbout] = useState<About>(from ? "BOOKING_MODIFICATION" : "GENERAL_CONCIERGE");
  const [trip, setTrip] = useState(from ?? "");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key] = useState(() => Crypto.randomUUID());

  const trips = (bookings.data ?? []).slice(0, 6).map((b) => ({ number: b.bookingNumber, place: splitName(placeOf(b, data?.trips).trip?.name ?? b.package?.name.split(" · ")[0] ?? b.bookingNumber).place }));
  const urgent = about === "ON_TRIP_EMERGENCY";

  if (guest === null)
    return (
      <Page title="Write to us" onBack={back}>
        <Notice title="Sign in to write to us." text="Our answer then shows up here, and in your mail.">
          <Button label="Sign in" onPress={() => withGuest("help")} />
        </Notice>
      </Page>
    );

  const send = async () => {
    const message = text.trim();
    if (message.length < 5) {
      haptic.fix();
      return setError("Tell us a little more, so we can help.");
    }
    setBusy(true);
    setError(null);
    try {
      const label = ABOUT.find((a) => a.value === about)?.label ?? "A trip";
      const place = trips.find((t) => t.number === trip)?.place;
      const made = await api<{ ticketNumber: string }>("/api/support/tickets", {
        body: { customerName: guest?.name ?? guest?.email.split("@")[0], customerEmail: guest?.email, customerPhone: guest?.phone, subject: place ? `${label}: ${place}` : label, message, category: about, priority: urgent ? "URGENT" : "MEDIUM", ...(trip ? { bookingNumber: trip } : {}) },
        idempotencyKey: `${key}-${message.length}-${about.length}-${trip}`,
        timeoutMs: 30_000,
      });
      haptic.done();
      toast("Sent. We answer here and by email.");
      await queryClient.invalidateQueries({ queryKey: ["mine", "questions"] });
      router.replace({ pathname: "/help/[number]", params: { number: made.ticketNumber } });
    } catch (e) {
      haptic.fix();
      setError(explain(e));
      setBusy(false);
    }
  };

  return (
    <Page title="Write to us" onBack={() => !busy && back()}>
      <KeyboardAwareScrollView bottomOffset={96} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}>
        <Pills label="What is it about?" options={ABOUT} value={about} onChange={setAbout} />
        {urgent ? (
          <Press onPress={() => void call()} style={styles.urgent}>
            <Txt as="strong">Calling is faster while you’re travelling.</Txt>
            <Txt as="label" tone="action">
              Call us now
            </Txt>
          </Press>
        ) : null}
        {trips.length > 0 ? <Pills label="Which trip?" options={[...trips.map((t) => ({ value: t.number, label: t.place })), { value: "", label: "None of these" }]} value={trip} onChange={setTrip} /> : null}
        <View>
          <Field label="Your message" value={text} onChangeText={(v) => (setText(v), setError(null))} error={error} multiline numberOfLines={6} maxLength={5000} editable={!busy} textAlignVertical="top" />
        </View>
        <Button label="Send" busyLabel="Sending it" busy={busy} onPress={() => void send()} />
      </KeyboardAwareScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.m, gap: space.xl },
  urgent: { padding: space.l, borderRadius: radius.panel, backgroundColor: color.rose, gap: space.xs },
});
