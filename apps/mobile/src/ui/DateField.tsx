import { typeDate } from "~/lib/dates";
import { Field, type FieldProps } from "./Field";

/** A date typed on the number pad. For a birth date in 1968 that beats spinning a wheel. */
export function DateField({ value, onChangeText, ...rest }: Omit<FieldProps, "keyboardType" | "onChangeText" | "value"> & { value: string; onChangeText: (v: string) => void }) {
  return <Field placeholder="DD/MM/YYYY" keyboardType="number-pad" inputMode="numeric" maxLength={10} autoComplete="off" {...rest} value={value} onChangeText={(v) => onChangeText(typeDate(v, value))} />;
}
