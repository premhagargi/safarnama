import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { checkPassport, SEXES, type PassportDetails } from "@/lib/passports/rules";
import { api, ApiError, explain } from "~/lib/api";
import { fromIso, indiaToday, toIso } from "~/lib/dates";
import { haptic } from "~/lib/haptics";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { DateField } from "~/ui/DateField";
import { Field } from "~/ui/Field";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Pills } from "~/ui/Pills";
import { Press } from "~/ui/Press";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";
import { usePlaces } from "~/ui/usePlaces";
import { Scanner, scannerTheme } from "../documents/scanner";
import { refreshPeople, type PersonRow } from "./data";

type Values = Omit<PassportDetails, "sex"> & { sex: string };
const SEX = SEXES.map((s) => ({ value: s.value as string, label: s.value === "X" ? "X" : s.label }));

function start(p: PersonRow): Values {
  if (p.passport) {
    const v = p.passport;
    return { surname: v.surname, givenNames: v.givenNames, number: "", nationality: v.nationality, sex: v.sex, dob: fromIso(v.dob), placeOfBirth: v.placeOfBirth, placeOfIssue: v.placeOfIssue, issuedOn: fromIso(v.issuedOn), expiresOn: fromIso(v.expiresOn) };
  }
  // A first guess: the last word of a name is usually the surname.
  const words = p.fullName.trim().toUpperCase().split(/\s+/);
  const given = words.length > 1 ? words.slice(0, -1).join(" ") : (words[0] ?? "");
  const sex = p.gender?.toUpperCase() === "FEMALE" ? "F" : p.gender?.toUpperCase() === "MALE" ? "M" : "";
  return { surname: words.length > 1 ? (words.at(-1) ?? "") : "", givenNames: given, number: "", nationality: "Indian", sex, dob: p.dateOfBirth ? fromIso(p.dateOfBirth) : "", placeOfBirth: "", placeOfIssue: "", issuedOn: "", expiresOn: "" };
}

/** A passport for the account, scanned or typed. No photo is kept here: a trip asks for one only when it needs it. */
export function PassportForm({ person, onBack }: { person: PersonRow; onBack: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const [v, setV] = useState(() => start(person));
  const [consent, setConsent] = useState(false);
  const [wrong, setWrong] = useState<{ field: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const { scroll, mark, keep, show } = usePlaces();
  const saved = person.passport;
  const called = person.fullName.split(" ")[0] ?? "";
  const error = (id: string) => (wrong?.field === id ? wrong.text : null);
  const set = (id: keyof Values) => (text: string) => {
    setV((now) => ({ ...now, [id]: text }));
    if (wrong) setWrong(null);
  };
  const point = (field: string, text: string) => {
    haptic.fix();
    setWrong({ field, text });
    show(field);
  };

  /** Throws with words the guest can act on. */
  const put = async (details: Record<string, unknown>) => {
    await api(`/api/user/passports/${person.id}`, { method: "PUT", body: { ...details, consent: true } });
    await refreshPeople();
    haptic.done();
    toast(called ? `${called}’s passport is saved` : "The passport is saved");
  };

  const submit = async () => {
    const details = { ...v, dob: toIso(v.dob), issuedOn: toIso(v.issuedOn), expiresOn: toIso(v.expiresOn) };
    const checked = checkPassport({ ...details, consent }, { today: indiaToday(), keepNumber: saved !== null });
    if (!checked.ok) return point(checked.field, checked.message);
    setBusy(true);
    try {
      await put(details);
      onBack();
    } catch (e) {
      point(e instanceof ApiError && e.code?.startsWith("FIELD_") ? e.code.slice(6) : "form", explain(e));
    } finally {
      setBusy(false);
    }
  };

  if (scanning && Scanner)
    return (
      <Scanner
        traveller={called}
        today={indiaToday()}
        bookedName={person.fullName}
        theme={scannerTheme}
        onSave={async (d) => {
          try {
            await put({ surname: d.surname, givenNames: d.givenNames, number: d.number, nationality: d.nationality, sex: d.sex, dob: d.dob, issuedOn: d.issuedOn, expiresOn: d.expiresOn, placeOfBirth: "", placeOfIssue: "" });
          } catch (e) {
            // The scanner only says it didn't save. This says why.
            toast(explain(e));
            throw e;
          }
          onBack();
        }}
        onType={() => setScanning(false)}
        onClose={() => setScanning(false)}
      />
    );

  const keepIt = (
    <View onLayout={(e) => mark("consent", e)}>
      <Check on={consent} onChange={(on) => (setConsent(on), setWrong(null))} label="Save this passport to my account" wrong={error("consent") !== null}>
        <Txt as="small">Save it to my account, to fill in documents for trips I book. For anyone under 18, I’m their parent or guardian.</Txt>
      </Check>
      <Txt as="small" accessibilityLiveRegion="polite" style={styles.wrong}>
        {error("consent") ?? " "}
      </Txt>
    </View>
  );
  const text = (id: keyof Values, label: string, extra: object = {}) => (
    <View onLayout={(e) => mark(id, e)}>
      <Field ref={(n) => keep(id, n)} label={label} value={v[id]} onChangeText={set(id)} error={error(id)} autoCapitalize="characters" autoCorrect={false} autoComplete="off" spellCheck={false} maxLength={60} editable={!busy} {...extra} />
    </View>
  );
  const date = (id: "dob" | "issuedOn" | "expiresOn", label: string) => (
    <View onLayout={(e) => mark(id, e)}>
      <DateField ref={(n) => keep(id, n)} label={label} value={v[id]} onChangeText={set(id)} error={error(id)} editable={!busy} />
    </View>
  );

  return (
    <Page title={`${called}’s passport`} onBack={() => !busy && onBack()}>
      <KeyboardAwareScrollView ref={scroll} bottomOffset={space.xl} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}>
        {Scanner ? (
          <>
            {keepIt}
            <Press onPress={() => (consent ? setScanning(true) : point("consent", "Please tick this first, so we can keep it."))} accessibilityLabel="Scan the passport with your camera. It reads the details for you." style={styles.scan}>
              <Icon name="passport" size={28} color={color.ink} />
              <View style={styles.fill}>
                <Txt as="strong">Scan it</Txt>
                <Txt as="small" tone="soft">
                  The camera reads the details, on this phone.
                </Txt>
              </View>
              <Icon name="chevronRight" size={18} color={color.inkMuted} />
            </Press>
          </>
        ) : null}
        {text("number", "Passport number", { placeholder: saved ? `The saved one, ending ${saved.last4}` : "K1234567", maxLength: 12 })}
        {text("surname", "Surname", { hint: "Leave it empty if the passport has none." })}
        {text("givenNames", "Given names")}
        {text("nationality", "Nationality", { autoCapitalize: "words", maxLength: 40 })}
        <View onLayout={(e) => mark("sex", e)}>
          <Pills label="Sex, as printed" options={SEX} value={v.sex} onChange={set("sex")} />
          <Txt as="small" accessibilityLiveRegion="polite" style={[styles.wrong, styles.flush]}>
            {error("sex") ?? " "}
          </Txt>
        </View>
        {date("dob", "Date of birth")}
        {date("issuedOn", "Date of issue")}
        {date("expiresOn", "Date of expiry")}
        {text("placeOfBirth", "Place of birth", { hint: "Optional" })}
        {text("placeOfIssue", "Place of issue", { hint: "Optional" })}
        {Scanner ? null : keepIt}
        <Txt as="small" accessibilityLiveRegion="assertive" style={[styles.wrong, styles.flush]}>
          {error("form") ?? " "}
        </Txt>
        <Button label={saved ? "Save the changes" : "Save the passport"} busyLabel="Saving it safely" busy={busy} onPress={() => void submit()} />
      </KeyboardAwareScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.m, gap: space.m },
  scan: { flexDirection: "row", alignItems: "center", gap: space.l, padding: space.l, minHeight: 80, borderRadius: radius.panel, backgroundColor: color.sky, marginBottom: space.m },
  fill: { flex: 1 },
  wrong: { color: color.actionPressed, minHeight: 20, marginLeft: 36 },
  flush: { marginLeft: 0, marginTop: 6 },
});
