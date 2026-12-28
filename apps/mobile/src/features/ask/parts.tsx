import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { realName } from "~/features/account/profile";
import { openPage } from "~/lib/openPage";
import { useGuest } from "~/lib/session";
import { color, space } from "~/theme/tokens";
import { Check } from "~/ui/Check";
import { Field } from "~/ui/Field";
import { Icon } from "~/ui/Icon";
import { Txt } from "~/ui/Txt";
import type { Contact } from "./rules";

/** Name, number and email, filled in for a guest who is signed in. */
export function useContact() {
  const guest = useGuest();
  const [typed, setTyped] = useState<Partial<Contact>>({});
  const known: Contact = { name: guest ? (realName(guest.name, guest.email) ?? "") : "", phone: guest?.phone ?? "", email: guest?.email ?? "" };
  return { contact: { ...known, ...typed }, set: (next: Partial<Contact>) => setTyped((now) => ({ ...now, ...next })) };
}

export function ContactFields({ contact, set, error, busy, emailNeeded = false, nameLabel = "Your name" }: { contact: Contact; set: (c: Partial<Contact>) => void; error: (f: string) => string | null; busy: boolean; emailNeeded?: boolean; nameLabel?: string }) {
  return (
    <>
      <Field label={nameLabel} value={contact.name} onChangeText={(name) => set({ name })} error={error("name")} autoComplete="name" autoCapitalize="words" maxLength={120} editable={!busy} />
      <Field label="Mobile number" value={contact.phone} onChangeText={(phone) => set({ phone })} error={error("phone")} placeholder="98765 43210" keyboardType="phone-pad" inputMode="tel" autoComplete="tel" maxLength={20} editable={!busy} />
      <Field label={emailNeeded ? "Email" : "Email, if you like"} value={contact.email} onChangeText={(email) => set({ email })} error={error("email")} keyboardType="email-address" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect={false} maxLength={160} editable={!busy} />
    </>
  );
}

export function Consent({ on, onChange, error }: { on: boolean; onChange: (on: boolean) => void; error: string | null }) {
  return (
    <View>
      <Check on={on} onChange={onChange} label="One X Destiny may use these details to reply to me about this" wrong={error !== null && !on}>
        <Txt as="small">
          One X Destiny may use these details to reply to me about this, as set out in the{" "}
          <Txt as="smallStrong" onPress={() => void openPage("privacy")} accessibilityRole="link" style={styles.link}>
            privacy policy
          </Txt>
          .
        </Txt>
      </Check>
      <Txt as="small" accessibilityLiveRegion="assertive" style={styles.wrong}>
        {error ?? " "}
      </Txt>
    </View>
  );
}

/** Takes the form's place once it has gone. The tick draws the eye, the words say what happens next. */
export function Sent({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.sent} accessibilityLiveRegion="polite">
      <Animated.View entering={ZoomIn.springify().damping(14).stiffness(180)} style={styles.tick}>
        <Icon name="check" size={28} color={color.cream} stroke={2.6} />
      </Animated.View>
      <Txt as="title">{title}</Txt>
      <Txt tone="soft">{text}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: "underline" },
  wrong: { color: color.actionPressed, minHeight: 20, marginTop: space.xs },
  sent: { gap: space.m, paddingVertical: space.l },
  tick: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.ok, alignItems: "center", justifyContent: "center" },
});
