import * as WebBrowser from "expo-web-browser";
import { ScrollView, StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { sitePage } from "~/lib/site";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { Field } from "~/ui/Field";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import type { SignIn } from "./useSignIn";
import { betterEmail, endings, withEnding } from "./words";

const open = (path: string) => void WebBrowser.openBrowserAsync(sitePage(path)).catch(() => {});

/** One field. New or not, the guest does the same thing, so nobody has to remember whether they signed up. */
export function EmailStep({ flow }: { flow: SignIn }) {
  const better = betterEmail(flow.email);
  const ends = better ? [] : endings(flow.email);
  const go = () => void flow.send(flow.email);
  const use = (next: string) => {
    haptic.tick();
    flow.setEmail(next);
  };
  return (
    <View>
      <Field
        label="Email"
        value={flow.email}
        onChangeText={flow.setEmail}
        error={flow.emailError}
        placeholder="you@gmail.com"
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
      {/* Always this tall, so offering an ending never pushes the button down. */}
      <View style={styles.offers}>
        {better ? (
          <Press onPress={() => use(better)} accessibilityLabel={`Did you mean ${better}? Use it`} style={[styles.chip, styles.better]}>
            <Txt as="small" numberOfLines={1}>
              Did you mean <Txt as="smallStrong">{better}</Txt>?
            </Txt>
          </Press>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.ends}>
            {ends.map((e) => (
              <Press key={e} onPress={() => use(withEnding(flow.email, e))} accessibilityLabel={`End with @${e}`} style={styles.chip}>
                <Txt as="smallStrong">@{e}</Txt>
              </Press>
            ))}
          </ScrollView>
        )}
      </View>
      <Button label="Continue" busyLabel="Sending your code" onPress={go} busy={flow.busy === "sending"} />
      <View style={styles.news}>
        <Check on={flow.tripNews} onChange={flow.setTripNews} label="Email me about new trips and dates" />
      </View>
      <Txt as="small" tone="muted" style={styles.terms}>
        By continuing you agree to our{" "}
        <Txt as="smallStrong" tone="soft" style={styles.link} accessibilityRole="link" onPress={() => open("terms")}>
          terms
        </Txt>{" "}
        and{" "}
        <Txt as="smallStrong" tone="soft" style={styles.link} accessibilityRole="link" onPress={() => open("privacy")}>
          privacy policy
        </Txt>
        .
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  offers: { height: 44, marginTop: space.xs, marginBottom: space.m, justifyContent: "center" },
  ends: { gap: space.s },
  chip: { height: 40, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  better: { alignSelf: "flex-start", maxWidth: "100%", backgroundColor: color.honey },
  news: { marginTop: space.s },
  terms: { marginTop: space.xs },
  link: { textDecorationLine: "underline" },
});
