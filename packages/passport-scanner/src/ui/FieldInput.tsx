/** One detail, typed. Dates are three boxes, day first, so nobody has to guess the order. */
import { useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import type { Field } from "../core";
import * as copy from "../copy";
import { Words } from "./parts";
import type { ScannerTheme } from "./theme";

type Props = { t: ScannerTheme; field: Field; value: string; onChange(v: string): void; error: string | null; onDone(): void };
type Box = { focus(): void };
const isDate = (f: Field) => f === "dob" || f === "issuedOn" || f === "expiresOn";

export function FieldInput(p: Props) {
  return (
    <View>
      {isDate(p.field) ? <DateBoxes {...p} /> : p.field === "sex" ? <SexChoice {...p} /> : <TextBox {...p} />}
      {/* Its line is always there, so a message never pushes the buttons down. */}
      <View style={s.error} accessibilityLiveRegion="polite">
        <Words t={p.t} size={14} color={p.t.action} weight="medium" accessibilityRole={p.error ? "alert" : undefined}>
          {p.error ?? " "}
        </Words>
      </View>
    </View>
  );
}

const box = (t: ScannerTheme, bad: boolean) => [s.box, { borderColor: bad ? t.action : t.text, backgroundColor: t.surface }];

function TextBox({ t, field, value, onChange, error, onDone }: Props) {
  const code = field === "number";
  return (
    <TextInput
      accessibilityLabel={copy.typeIt(field)}
      value={value}
      onChangeText={(v) => onChange(code ? v.replace(/[^a-z0-9]/gi, "").toUpperCase() : field === "nationality" ? v : v.toUpperCase())}
      autoCapitalize={field === "nationality" ? "words" : "characters"}
      autoCorrect={false}
      autoComplete="off"
      importantForAutofill="no"
      spellCheck={false}
      maxLength={code ? 14 : 60}
      returnKeyType="done"
      onSubmitEditing={onDone}
      maxFontSizeMultiplier={1.5}
      autoFocus
      style={[box(t, !!error), s.input, { color: t.text }, t.font.medium]}
    />
  );
}

function DateBoxes({ t, field, value, onChange, error, onDone }: Props) {
  const [y = "", m = "", d = ""] = value.split("-");
  const [parts, setParts] = useState({ d, m, y });
  const month = useRef<Box | null>(null), year = useRef<Box | null>(null);
  const set = (k: "d" | "m" | "y", raw: string) => {
    const v = raw.replace(/\D/g, "").slice(0, k === "y" ? 4 : 2);
    const next = { ...parts, [k]: v };
    setParts(next);
    const all = next.d || next.m || next.y;
    onChange(all ? `${next.y}-${next.m.padStart(2, "0")}-${next.d.padStart(2, "0")}` : "");
    if (v.length === 2 && k === "d") month.current?.focus();
    if (v.length === 2 && k === "m") year.current?.focus();
  };
  const part = (k: "d" | "m" | "y", hint: string, name: string) => (
    <TextInput
      ref={(box: Box | null) => {
        if (k === "m") month.current = box;
        if (k === "y") year.current = box;
      }}
      accessibilityLabel={`${copy.FIELD[field]}, ${name}`}
      value={parts[k]}
      onChangeText={(v) => set(k, v)}
      placeholder={hint}
      placeholderTextColor={t.textSoft}
      keyboardType="number-pad"
      maxLength={k === "y" ? 4 : 2}
      autoFocus={k === "d"}
      autoComplete="off"
      importantForAutofill="no"
      selectTextOnFocus
      onSubmitEditing={onDone}
      maxFontSizeMultiplier={1.4}
      style={[box(t, !!error), s.input, s.part, { flex: k === "y" ? 1.6 : 1, color: t.text }, t.font.medium]}
    />
  );
  return (
    <View style={s.row}>
      {part("d", "DD", "day")}
      {part("m", "MM", "month")}
      {part("y", "YYYY", "year")}
    </View>
  );
}

function SexChoice({ t, value, onChange }: Props) {
  return (
    <View style={s.row} accessibilityRole="radiogroup">
      {(["F", "M", "X"] as const).map((v) => (
        <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: value === v }} accessibilityLabel={copy.SEX[v]} onPress={() => onChange(v)} style={[box(t, false), s.choice, value === v && { backgroundColor: t.text }]}>
          <Words t={t} size={16} weight="medium" color={value === v ? t.surface : t.text} max={1.3}>
            {copy.SEX[v]}
          </Words>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  box: { minHeight: 54, borderRadius: 16, borderWidth: 2 },
  input: { fontSize: 18, paddingHorizontal: 16, paddingVertical: 10 },
  part: { textAlign: "center", paddingHorizontal: 4, minWidth: 0 },
  choice: { flex: 1, alignItems: "center", justifyContent: "center" },
  error: { minHeight: 26, paddingTop: 4 },
});
