import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import { ORIGINS } from "@/data/origins";
import { space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Select } from "~/ui/Select";
import { Consent, ContactFields, Sent, useContact } from "../ask/parts";
import { contactProblem } from "../ask/rules";
import { useSend } from "../ask/useSend";

export const CATEGORIES = [
  ["Stays", "Boutique hotels, heritage houses, estate bungalows, lodges, homestays"],
  ["Food", "Restaurants, home kitchens, cafés and cooks with a story"],
  ["Wellness", "Spas and treatment houses"],
  ["Transport", "Coaches, tempo travellers and car services"],
  ["Activities", "Guides, naturalists, boats, walks and workshops"],
] as const;

const PLACES = [...new Set([...ORIGINS.map((o) => o.name), ...DESTINATIONS.map((d) => d.city)]), "Other"].map((p) => ({ value: p, label: p }));

/** A business asking to be part of our trips. Lands in the team's review list. */
export function PartnerForm() {
  const { contact, set } = useContact();
  const { state, busy, send, fail, clear, error } = useSend();
  const [f, setF] = useState({ business: "", category: "", city: "", role: "", website: "", instagram: "", capacity: "", about: "" });
  const [consent, setConsent] = useState(false);
  if (state === "sent") return <Sent title="Thank you. It’s with the team." text="We review every application carefully and reply within seven business days. We may ask for a few photographs or a visit." />;
  const put = (key: keyof typeof f) => (v: string) => {
    clear();
    setF((now) => ({ ...now, [key]: v }));
  };
  const go = () => {
    if (f.business.trim().length < 2) return fail({ field: "business", text: "Add the name of your business." });
    if (!f.category) return fail({ field: "category", text: "Choose the one that fits best." });
    if (!f.city) return fail({ field: "city", text: "Choose where you are." });
    const problem = contactProblem(contact, true);
    if (problem) return fail(problem);
    if (!consent) return fail({ field: "consent", text: "Please tick this so we can reply to you." });
    void send({
      kind: "PARTNER",
      name: contact.name,
      phone: contact.phone,
      email: contact.email.trim(),
      subject: f.business.trim(),
      payload: { businessName: f.business.trim(), category: f.category, city: f.city, contactRole: f.role.trim() || undefined, website: f.website.trim() || undefined, instagram: f.instagram.trim() || undefined, capacity: f.capacity.trim() || undefined, message: f.about.trim() || undefined },
    });
  };
  return (
    <View style={styles.form}>
      <Field label="Business name" value={f.business} onChangeText={put("business")} error={error("business")} maxLength={120} editable={!busy} autoCapitalize="words" />
      <Select label="What you do" value={f.category} options={CATEGORIES.map(([value, detail]) => ({ value, label: value, detail }))} onChange={put("category")} error={error("category")} disabled={busy} />
      <Select label="City or area" value={f.city} options={PLACES} onChange={put("city")} error={error("city")} disabled={busy} />
      <ContactFields contact={contact} set={(c) => (clear(), set(c))} error={error} busy={busy} emailNeeded />
      <Field label="Your role, if you like" value={f.role} onChangeText={put("role")} placeholder="Owner, manager" maxLength={80} editable={!busy} />
      <Field label="Website, if you have one" value={f.website} onChangeText={put("website")} placeholder="https://" keyboardType="url" inputMode="url" autoCapitalize="none" autoCorrect={false} maxLength={200} editable={!busy} />
      <Field label="Instagram, if you have one" value={f.instagram} onChangeText={put("instagram")} placeholder="@handle" autoCapitalize="none" autoCorrect={false} maxLength={80} editable={!busy} />
      <Field label="How many guests can you host at once?" value={f.capacity} onChangeText={put("capacity")} placeholder="12 rooms, or a group of 20" maxLength={120} editable={!busy} />
      <Field label="What makes your place good?" value={f.about} onChangeText={put("about")} placeholder="In a line or two" multiline numberOfLines={4} maxLength={1200} textAlignVertical="top" editable={!busy} />
      <Consent on={consent} onChange={(v) => (clear(), setConsent(v))} error={error("consent") ?? error("form")} />
      <Button label="Send for review" busyLabel="Sending it" busy={busy} onPress={go} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space.m } });
