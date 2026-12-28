import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import { useCatalogue } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Select } from "~/ui/Select";
import { Stepper } from "~/ui/Stepper";
import { Txt } from "~/ui/Txt";
import { Consent, ContactFields, Sent, useContact } from "./parts";
import { contactProblem, enquirySubject } from "./rules";
import { useSend } from "./useSend";

/** The site's enquiry form. About one trip when one is picked, otherwise a general question. */
export function EnquiryForm({ from, trip: givenTrip = "", interest: givenInterest = "" }: { /** Where in the app it was sent from, for the team. */ from: string; trip?: string; interest?: string }) {
  const { data } = useCatalogue();
  const mine = useCity();
  const { contact, set } = useContact();
  const { state, busy, send, fail, clear, error } = useSend();
  const [trip, setTrip] = useState(givenTrip);
  const [interest, setInterest] = useState(givenInterest);
  const [cityPicked, setCity] = useState<string | null>(null);
  const [people, setPeople] = useState(2);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);

  if (state === "sent") return <Sent title="Thank you. We have it." text="Someone on the team will reach you on the number you gave, usually within a day." />;

  const city = cityPicked ?? data?.origins.find((o) => o.slug === mine)?.name ?? "";
  const cities = [{ value: "", label: "Not sure yet" }, ...(data?.origins ?? []).map((o) => ({ value: o.name, label: o.name })), { value: "Somewhere else", label: "Somewhere else" }];
  const trips = [{ value: "", label: "I’m still deciding" }, ...(data?.trips ?? []).map((t) => ({ value: t.slug, label: t.name, detail: `${t.days} days` }))];
  const places = [{ value: "", label: "Anywhere" }, ...DESTINATIONS.map((d) => ({ value: d.slug, label: d.city, detail: d.region }))];

  const go = () => {
    const problem = contactProblem(contact);
    if (problem) return fail(problem);
    if (!consent) return fail({ field: "consent", text: "Please tick this so we can reply to you." });
    const place = DESTINATIONS.find((d) => d.slug === interest)?.city ?? "";
    void send({
      kind: trip ? "TRIP" : "LEAD",
      name: contact.name,
      phone: contact.phone,
      email: contact.email.trim() || undefined,
      subject: trip || enquirySubject(place, message),
      payload: { city: city || undefined, message: message.trim() || undefined, source: `app-${from}`, ...(trip ? { tripSlug: trip, travellers: people } : place ? { destinationWishlist: place } : {}) },
    });
  };
  const touch = <T,>(run: (v: T) => void) => (v: T) => {
    clear();
    run(v);
  };

  return (
    <View style={styles.form}>
      <ContactFields contact={contact} set={touch(set)} error={error} busy={busy} />
      <Select label="Leaving from" value={city} options={cities} onChange={setCity} disabled={busy} />
      <Select label="Which trip?" value={trip} options={trips} onChange={setTrip} disabled={busy} />
      {trip ? (
        <View style={styles.people}>
          <Txt as="label" style={styles.fill}>
            People
          </Txt>
          <Stepper value={people} max={20} onChange={setPeople} label="People" />
        </View>
      ) : (
        <Select label="Drawn to" value={interest} options={places} onChange={setInterest} disabled={busy} />
      )}
      <Field label="Anything we should know" value={message} onChangeText={touch(setMessage)} placeholder="Dates you have in mind, who is travelling, anything about food or pace." multiline numberOfLines={4} maxLength={1200} textAlignVertical="top" editable={!busy} />
      <Consent on={consent} onChange={touch(setConsent)} error={error("consent") ?? error("form")} />
      <Button label="Send enquiry" busyLabel="Sending it" busy={busy} onPress={go} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.s },
  people: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 64, marginBottom: space.m },
  fill: { flex: 1 },
});
