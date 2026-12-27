import * as Crypto from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gender } from "~/features/book/PersonFields";
import { realName } from "~/features/account/profile";
import { passportWords, refreshPeople, usePeople, type PersonRow } from "~/features/people/data";
import { sure } from "~/features/sure";
import { api, explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { fromIso, indiaToday, toIso } from "~/lib/dates";
import { haptic } from "~/lib/haptics";
import { currentGuest } from "~/lib/session";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { DateField } from "~/ui/DateField";
import { Field } from "~/ui/Field";
import { Page } from "~/ui/Page";
import { RowLink } from "~/ui/RowLink";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const people = usePeople();
  const back = goBack("/people");
  if (id === "new") return <Person person={null} first={people.rows?.length === 0} onBack={back} />;
  const person = people.rows?.find((p) => p.id === id);
  if (person) return <Person key={person.id} person={person} passportsOff={people.off} first={false} onBack={back} />;
  return (
    <Page title="Person" onBack={back}>
      {people.error && !people.rows ? (
        <Trouble title="We couldn’t load this." text={explain(people.error)} onRetry={() => void people.refetch()} busy={people.busy} />
      ) : people.rows ? <Notice title="We couldn’t find them." text="They may have been removed on another device." /> : <Ghost style={{ height: 56, margin: space.gutter, borderRadius: radius.field }} />}
    </Page>
  );
}

function Person({ person, passportsOff = false, first, onBack }: { person: PersonRow | null; passportsOff?: boolean; /** The first one saved is the guest. */ first: boolean; onBack: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const me = currentGuest();
  const [name, setName] = useState(person?.fullName ?? (first ? (me ? (realName(me.name, me.email) ?? "") : "") : ""));
  const [dob, setDob] = useState(person?.dateOfBirth ? fromIso(person.dateOfBirth) : "");
  const [gender, setGender] = useState(person?.gender?.toLowerCase() ?? "");
  const [wrong, setWrong] = useState<{ field: "name" | "dob" | "form"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [key] = useState(() => Crypto.randomUUID());
  const changed = !person || name.trim() !== person.fullName || (toIso(dob) || null) !== (person.dateOfBirth || null) || gender !== (person.gender?.toLowerCase() ?? "");
  const called = person?.fullName.split(" ")[0] ?? "them";

  const fail = (field: "name" | "dob" | "form", text: string) => {
    haptic.fix();
    setWrong({ field, text });
  };
  const save = async () => {
    const fullName = name.trim().replace(/\s+/g, " ");
    const born = toIso(dob);
    if (fullName.length < 2) return fail("name", "Type their name as it is on their ID.");
    if (dob && (!born || born >= indiaToday() || born < "1900-01-01")) return fail("dob", "Check the date, like 24/12/1995.");
    setBusy(true);
    setWrong(null);
    try {
      const body = { fullName, dateOfBirth: born || null, gender: gender || null };
      if (person) await api(`/api/user/travellers/${person.id}`, { method: "PATCH", body });
      else await api("/api/user/travellers", { body: { ...body, isLead: first, relationship: first ? "SELF" : "OTHER" }, idempotencyKey: `${key}-${fullName.length}-${born}` });
      await refreshPeople();
      haptic.done();
      toast(person ? `${fullName} is saved` : `${fullName} is added`);
      onBack();
    } catch (e) {
      fail("form", explain(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    person &&
    sure({
      title: `Remove ${called}?`,
      text: person.passport ? "Their details and saved passport are deleted for good. Trips already booked don’t change." : "Their details are deleted for good. Trips already booked don’t change.",
      yes: `Remove ${called}`,
      busy: "Removing",
      no: "Keep them",
      done: `${person.fullName} is removed`,
      run: async () => {
        await api(`/api/user/travellers/${person.id}`, { method: "DELETE" });
        await refreshPeople();
        setTimeout(onBack, 400);
      },
    });
  const removePassport = () =>
    person &&
    sure({
      title: `Delete ${called}’s passport?`,
      text: "We keep no copy. You can add it again any time.",
      yes: "Delete the passport",
      busy: "Deleting",
      no: "Keep it",
      done: `${called}’s passport is deleted`,
      run: async () => {
        await api(`/api/user/passports/${person.id}`, { method: "DELETE" });
        await refreshPeople();
      },
    });

  const words = person?.passport ? passportWords(person.passport) : null;
  const form = () => person && router.push({ pathname: "/passport/[id]", params: { id: person.id } });

  return (
    <Page title={person ? person.fullName : first ? "Your details" : "Add someone"} onBack={() => !busy && onBack()}>
      <KeyboardAwareScrollView bottomOffset={space.xl} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}>
        <Field label="Full name, as on the ID" value={name} onChangeText={(v) => (setName(v), setWrong(null))} error={wrong?.field === "name" ? wrong.text : null} autoCapitalize="words" autoComplete="off" autoCorrect={false} maxLength={80} editable={!busy} />
        <DateField label="Date of birth" hint="Optional" value={dob} onChangeText={(v) => (setDob(v), setWrong(null))} error={wrong?.field === "dob" ? wrong.text : null} editable={!busy} />
        <Gender value={gender} onChange={setGender} who={called} />
        <Txt as="small" accessibilityLiveRegion="assertive" style={styles.wrong}>
          {wrong?.field === "form" ? wrong.text : " "}
        </Txt>
        <Button label="Save" busyLabel="Saving" busy={busy} disabled={!changed} onPress={() => void save()} />

        {person && !passportsOff ? (
          <View style={styles.part}>
            <Txt as="title" accessibilityRole="header">
              Passport
            </Txt>
            {words || person.unreadable ? (
              <>
                <Txt tone="soft" style={words?.tone === "over" ? styles.over : null}>
                  {words?.text ?? "We can’t open the saved one any more. Delete it and add it again."}
                </Txt>
                <View>
                  {words ? <RowLink icon="eye" title="Show the number" detail="Needs a code from your mail" onPress={() => router.push({ pathname: "/reveal/[id]", params: { id: person.id } })} /> : null}
                  {words ? <RowLink icon="edit" title="Change it" onPress={form} /> : null}
                  <RowLink icon="trash" title="Delete the passport" danger onPress={removePassport} />
                </View>
              </>
            ) : (
              <>
                <Txt tone="soft">Save it once, and trips abroad fill it in for you.</Txt>
                <Button label="Add the passport" kind="quiet" onPress={form} />
              </>
            )}
          </View>
        ) : null}
        {person ? (
          <View style={styles.part}>
            <Button label={`Remove ${called}`} kind="danger" onPress={remove} />
          </View>
        ) : null}
      </KeyboardAwareScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.m, gap: space.m },
  part: { marginTop: space.xl, gap: space.m },
  wrong: { color: color.actionPressed, minHeight: 20 },
  over: { color: color.actionPressed },
});
