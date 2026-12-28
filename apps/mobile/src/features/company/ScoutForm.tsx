import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ORIGINS } from "@/data/origins";
import { space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Select } from "~/ui/Select";
import { Consent, ContactFields, Sent, useContact } from "../ask/parts";
import { contactProblem } from "../ask/rules";
import { useSend } from "../ask/useSend";

const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "Postgraduate", "Recently graduated"].map((y) => ({ value: y, label: y }));
const CITIES = [...ORIGINS.map((o) => o.name), "Somewhere else"].map((c) => ({ value: c, label: c }));

/** A student asking to be a Scout. The team reads each one and sends the way in. */
export function ScoutForm() {
  const { contact, set } = useContact();
  const { state, busy, send, fail, clear, error } = useSend();
  const [f, setF] = useState({ college: "", year: "", city: "", instagram: "", why: "" });
  const [consent, setConsent] = useState(false);
  if (state === "sent") return <Sent title="Application received." text="We read every one. If it’s a yes, the team will send you what you need to start the trail." />;
  const put = (key: keyof typeof f) => (v: string) => {
    clear();
    setF((now) => ({ ...now, [key]: v }));
  };
  const go = () => {
    const problem = contactProblem(contact, true);
    if (problem) return fail(problem);
    if (f.college.trim().length < 2) return fail({ field: "college", text: "Add your college." });
    if (!f.year) return fail({ field: "year", text: "Choose your year." });
    if (!f.city) return fail({ field: "city", text: "Choose your city." });
    if (!consent) return fail({ field: "consent", text: "Please tick this so we can reply to you." });
    void send({ kind: "SCOUT", name: contact.name, phone: contact.phone, email: contact.email.trim(), payload: { college: f.college.trim(), year: f.year, city: f.city, instagram: f.instagram.trim() || undefined, why: f.why.trim() || undefined } });
  };
  return (
    <View style={styles.form}>
      <ContactFields contact={contact} set={(c) => (clear(), set(c))} error={error} busy={busy} emailNeeded nameLabel="Full name" />
      <Field label="College" value={f.college} onChangeText={put("college")} error={error("college")} maxLength={160} editable={!busy} autoCapitalize="words" />
      <Select label="Year" value={f.year} options={YEARS} onChange={put("year")} error={error("year")} disabled={busy} />
      <Select label="City" value={f.city} options={CITIES} onChange={put("city")} error={error("city")} disabled={busy} />
      <Field label="Instagram, if you have one" value={f.instagram} onChangeText={put("instagram")} placeholder="@handle" autoCapitalize="none" autoCorrect={false} maxLength={80} editable={!busy} />
      <Field label="Why you?" value={f.why} onChangeText={put("why")} placeholder="A couple of lines, if you like" multiline numberOfLines={3} maxLength={1200} textAlignVertical="top" editable={!busy} />
      <Consent on={consent} onChange={(v) => (clear(), setConsent(v))} error={error("consent") ?? error("form")} />
      <Button label="Apply to be a Scout" busyLabel="Sending it" busy={busy} onPress={go} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space.m } });
