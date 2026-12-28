import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { openPage } from "~/lib/openPage";
import { Button } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { Field } from "~/ui/Field";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { TALL, useRhythm } from "./rhythm";
import type { SignIn } from "./useSignIn";
import { betterEmail } from "./words";

const open = (path: string) => void openPage(path);

/** One field. New or not, the guest does the same thing, so nobody has to remember whether they signed up. */
export function EmailStep({ flow }: { flow: SignIn }) {
  // A likely slip is asked about once, when they send it, and never while they type. Sending again sends it as it is.
  const [asked, setAsked] = useState("");
  const better = asked === flow.email ? betterEmail(flow.email) : null;
  const { group, pair } = useRhythm();
  const go = () => {
    if (asked !== flow.email && betterEmail(flow.email)) {
      haptic.fix();
      setAsked(flow.email);
      return;
    }
    void flow.send(flow.email);
  };
  const use = (next: string) => {
    haptic.tick();
    flow.setEmail(next);
  };
  return (
    <View>
      <Field
        round
        label="Email"
        above={
          better && !flow.emailError ? (
            <Press onPress={() => use(better)} hitSlop={10} accessibilityLabel={`Did you mean ${better}? Use it`} style={styles.better}>
              <Txt as="small" numberOfLines={1}>
                Did you mean <Txt as="smallStrong" tone="action">{better}</Txt>?
              </Txt>
            </Press>
          ) : undefined
        }
        value={flow.email}
        onChangeText={flow.setEmail}
        error={flow.emailError}
        placeholder="Your email"
        keyboardType="email-address"
        inputMode="email"
        autoComplete="email"
        textContentType="emailAddress"
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="go"
        submitBehavior="submit"
        onSubmitEditing={go}
        editable={flow.busy === null}
        maxLength={254}
      />
      <Button kind="ink" label="Continue" busyLabel="Sending your code" onPress={go} busy={flow.busy === "sending"} style={{ minHeight: TALL, marginTop: pair }} />
      <View style={[styles.news, { marginTop: group - 10 }]}>
        <Check on={flow.tripNews} onChange={flow.setTripNews} label="Email me about new trips and dates" />
      </View>
      <Txt as="small" tone="muted" style={styles.terms}>
        By continuing you agree to our{" "}
        <Txt as="smallStrong" tone="soft" style={styles.link} accessibilityRole="link" onPress={() => open("terms")}>
          terms
        </Txt>{" "}
        and{" "}
        <Txt as="smallStrong" tone="soft" style={styles.link} accessibilityRole="link" onPress={() => open("privacy")}>
          privacy
        </Txt>
        .
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  better: { height: 24, justifyContent: "center" },
  news: { alignSelf: "center" },
  terms: { textAlign: "center", marginTop: 2 },
  link: { textDecorationLine: "underline" },
});
