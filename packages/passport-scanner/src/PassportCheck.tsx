/**
 * The guest checks what was read against their own photo. Anything the passport can't prove by itself is asked
 * about one thing at a time. Nothing leaves this screen until they press Save.
 */
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { checkPassport, fieldProblem, nationalityLabel, type Check, type Field, type PassportDetails } from "./core";
import * as copy from "./copy";
import { Bar } from "./PassportScanner";
import type { Photo } from "./native";
import type { ScanResult } from "./useScan";
import { FieldInput } from "./ui/FieldInput";
import { Icon } from "./ui/Icon";
import { PhotoCrop } from "./ui/PhotoCrop";
import { PillButton, RoundButton, Words } from "./ui/parts";
import { defaultTheme, type ScannerTheme } from "./ui/theme";
import { tap } from "./ui/haptics";
import { useStill } from "./ui/useStill";

/** What is handed over. `nationality` is a word, such as Indian, and `nationalityCode` the passport's own code when it was read. */
export type CheckedPassport = Omit<PassportDetails, "nationality" | "issuer"> & { nationality: string; nationalityCode: string };

export type PassportCheckProps = {
  result: ScanResult;
  traveller?: string;
  today: string;
  /** Last day of the trip, to check the passport lasts long enough. */
  tripEnds?: string;
  /** The name on the booking, to compare with the passport. */
  bookedName?: string;
  /** Save it. Throw to show the guest that it didn't work: what they typed stays. */
  onSave(details: CheckedPassport, photo: Photo | null): Promise<void>;
  onScanAgain(): void;
  onClose(): void;
  theme?: Partial<ScannerTheme>;
};

const ORDER: Field[] = ["surname", "givenNames", "number", "nationality", "dob", "sex", "issuedOn", "expiresOn"];
type Values = Record<Field, string>;

export function PassportCheck({ result, traveller, today, tripEnds, bookedName, onSave, onScanAgain, onClose, theme }: PassportCheckProps) {
  const t = useMemo(() => ({ ...defaultTheme, ...theme }), [theme]);
  const edge = useSafeAreaInsets();
  const still = useStill();
  const { draft, photo, spots } = result;
  const [values, setValues] = useState<Values>(() => ({ ...pick(draft.details), nationality: draft.details.nationality ? nationalityLabel(draft.details.nationality) : "", sex: draft.missing.includes("sex") ? "" : draft.details.sex }));
  // What the guest still has to answer, in the order the passport shows it. Details that couldn't be read come first.
  const [todo, setTodo] = useState<Field[]>(() => [...ORDER.filter((f) => draft.missing.includes(f)), ...ORDER.filter((f) => draft.confirm.includes(f))]);
  const [typed, setTyped] = useState<Field[]>([]);
  const [editing, setEditing] = useState<Field | null>(null);
  const [entry, setEntry] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const now = editing ?? todo[0] ?? null;
  const missing = !!now && !values[now] && now !== "surname";
  const typing = !!now && (editing !== null || missing);
  const details: PassportDetails = { ...values, sex: (values.sex || "X") as PassportDetails["sex"], issuer: draft.details.issuer };
  const code = values.nationality === nationalityLabel(draft.details.nationality) ? draft.details.nationality : "";
  const notices = useMemo(() => checkPassport({ ...details, nationality: "IND" }, { today, tripEnds, bookedName }), [details, today, tripEnds, bookedName]);

  const open = (f: Field) => {
    setEditing(f);
    setEntry(values[f]);
    setError(null);
    setWhole(false);
  };
  const keep = () => {
    if (!now) return;
    const v = entry.trim().replace(/\s+/g, " ");
    const bad = fieldProblem(now, v, details, today);
    if (bad) {
      tap("fix");
      return setError(copy.wrong(now, bad));
    }
    setValues((all) => ({ ...all, [now]: v }));
    setTyped((all) => (all.includes(now) ? all : [...all, now]));
    done(now);
  };
  const done = (f: Field) => {
    setTodo((all) => all.filter((x) => x !== f));
    setEditing(null);
    setEntry("");
    setError(null);
  };
  const save = async () => {
    const bad = ORDER.map((f) => [f, fieldProblem(f, values[f], details, today)] as const).find(([, p]) => p);
    if (bad?.[1]) {
      open(bad[0]);
      return setError(copy.wrong(bad[0], bad[1]));
    }
    setSaving(true);
    setFailed(false);
    try {
      await onSave({ ...pick(details), sex: details.sex, nationalityCode: code }, photo);
      tap("kept");
    } catch {
      tap("fix");
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: t.surface }}>
      <Bar t={t} top={edge.top} icon="back" title={copy.passportOf(traveller)} tint={t.calmButton} onClose={onClose} right={<RoundButton icon="again" label="Scan again" onPress={onScanAgain} color={t.calmButton} ink={t.text} />} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        {photo && <PhotoCrop t={t} photo={photo} spot={now ? spots[now] : undefined} whole={whole || !now} height={150} still={still} onPress={() => setWhole(!whole)} />}
        <View style={s.rows}>
          {ORDER.map((f) => (
            <Row key={f} t={t} field={f} value={show(f, values[f])} state={f === now ? "now" : typed.includes(f) ? "typed" : "read"} none={f === "surname" && !values[f]} onPress={() => open(f)} />
          ))}
        </View>
      </ScrollView>

      <View style={{ backgroundColor: now ? t.help : t.done, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingBottom: Math.max(edge.bottom, 18) }}>
        <View style={s.ask}>
          {typing && now ? (
            <>
              <Words t={t} size={20} weight="bold" accessibilityRole="header" style={s.askTitle}>
                {missing && !editing ? copy.worn(now).title : copy.typeIt(now)}
              </Words>
              <FieldInput key={now} t={t} field={now} value={entry} onChange={(v) => { setEntry(v); setError(null); }} error={error} onDone={keep} />
              <View style={s.acts}>
                <PillButton t={t} label="Use this" onPress={keep} style={s.grow} />
                {editing && <PillButton t={t} tone="soft" label="Cancel" onPress={() => { setEditing(null); setEntry(""); setError(null); }} />}
              </View>
            </>
          ) : now ? (
            <>
              <Words t={t} size={15} color={t.textSoft}>
                {copy.ask(now)}
              </Words>
              <Words t={t} size={26} weight="bold" accessibilityRole="header" max={1.35} style={s.answer}>
                {show(now, values[now], true) || "blank"}?
              </Words>
              <View style={s.acts}>
                <PillButton t={t} label={now === "givenNames" ? "Yes, they are" : "Yes, it does"} onPress={() => done(now)} />
                <PillButton t={t} tone="soft" label="Change it" onPress={() => open(now)} />
              </View>
            </>
          ) : (
            <>
              <Words t={t} size={22} weight="bold" accessibilityRole="header" max={1.35}>
                {failed ? "That didn’t save. Try again." : "Does everything match the photo?"}
              </Words>
              {notices.map((n) => (
                <Words key={n.kind} t={t} size={15} color={t.textSoft} style={s.notice}>
                  {notice(n)}
                </Words>
              ))}
              <View style={s.acts}>
                <PillButton t={t} label={failed ? "Save again" : "Yes, save it"} busy={saving} onPress={() => void save()} style={s.grow} />
              </View>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const pick = (d: PassportDetails) => ({ surname: d.surname, givenNames: d.givenNames, number: d.number, nationality: d.nationality, dob: d.dob, sex: d.sex, issuedOn: d.issuedOn, expiresOn: d.expiresOn });
const show = (f: Field, v: string, long = false) => (f === "dob" || f === "issuedOn" || f === "expiresOn" ? copy.longDate(v, !long) : f === "sex" ? copy.SEX[v as "F"] ?? "" : v);

function notice(c: Check): string {
  switch (c.kind) {
    case "expired":
      return `This passport ran out on ${copy.longDate(c.on)}. The trip needs a valid one.`;
    case "expires-soon":
      return `It runs out on ${copy.longDate(c.on)}. This trip needs it to last until ${copy.longDate(c.needed)}.`;
    case "name":
      return c.match === "DIFFERENT" ? `The booking says ${c.booked}. We’ll check with you before booking flights.` : `The booking says ${c.booked}. Flights will be booked in the passport’s name.`;
    case "other-nationality":
      return "";
  }
}

function Row({ t, field, value, state, none, onPress }: { t: ScannerTheme; field: Field; value: string; state: "now" | "typed" | "read"; none: boolean; onPress(): void }) {
  const text = none ? "None" : value || "Not read";
  const big = useWindowDimensions().fontScale > 1.2;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${copy.FIELD[field]}, ${text}${state === "typed" ? ", typed by you" : ""}. Change`} onPress={onPress} style={({ pressed }) => [s.row, { borderBottomColor: t.line, opacity: pressed ? 0.6 : 1 }]}>
      {/* With large text the value goes under its label, so neither has to break mid-word. */}
      <View style={big ? s.value : s.pair}>
        <Words t={t} size={14} color={t.textSoft} max={1.6} style={big ? undefined : s.label}>
          {copy.FIELD[field]}
        </Words>
        <Words t={t} size={16} weight="medium" color={value || none ? t.text : t.action} max={1.6} style={big ? undefined : s.value}>
          {text}
        </Words>
      </View>
      <Icon name="edit" size={17} color={state === "now" ? t.action : t.textSoft} weight={1.8} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 16 },
  rows: { marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", minHeight: 44, paddingVertical: 8, borderBottomWidth: 1, gap: 8 },
  label: { width: 112 },
  pair: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  value: { flex: 1 },
  ask: { paddingHorizontal: 20, paddingTop: 20 },
  askTitle: { marginBottom: 10 },
  answer: { marginTop: 2 },
  acts: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  grow: { flex: 1 },
  notice: { marginTop: 6 },
});
