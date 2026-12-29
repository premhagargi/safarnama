import { StyleSheet, View } from "react-native";
import { openPage } from "~/lib/openPage";
import { Button } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { Field } from "~/ui/Field";
import { Txt } from "~/ui/Txt";
import { TALL, useRhythm } from "./rhythm";
import type { SignIn } from "./useSignIn";

const open = (path: string) => void openPage(path);

/** One field. New or not, the guest does the same thing, so nobody has to remember whether they signed up. */
export function EmailStep({ flow }: { flow: SignIn }) {
  const { group, pair } = useRhythm();
  const go = () => void flow.send(flow.email);
  return (
    <View>
      <Field
        round
        label="Email"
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
  news: { alignSelf: "center" },
  terms: { textAlign: "center", marginTop: 2 },
  link: { textDecorationLine: "underline" },
});
