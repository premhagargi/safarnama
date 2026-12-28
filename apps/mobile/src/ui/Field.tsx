import { useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { color, radius, space, type } from "~/theme/tokens";
import { growth, Txt } from "./Txt";

export interface FieldProps extends Omit<TextInputProps, "style"> {
  label: string;
  /** Says what to fix. Its line is always there, so nothing moves when it shows. */
  error?: string | null;
  /** What the line says when nothing is wrong. */
  hint?: string;
  /** Takes the line's place, like a suggestion to tap. */
  below?: ReactNode;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  /** A soft, round field, for the one field on a page. */
  round?: boolean;
}

export function Field({ label, error, hint, below, onFocus, onBlur, ref, round = false, ...input }: FieldProps) {
  const [on, setOn] = useState(false);
  return (
    <View>
      <Txt as="label" style={[styles.label, round && styles.lineRound]} accessibilityElementsHidden importantForAccessibility="no">
        {label}
      </Txt>
      <TextInput
        ref={ref}
        accessibilityLabel={error ? `${label}. ${error}` : label}
        placeholderTextColor={color.inkMuted}
        selectionColor={color.action}
        cursorColor={color.action}
        maxFontSizeMultiplier={growth("body")}
        {...input}
        onFocus={(e) => {
          setOn(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setOn(false);
          onBlur?.(e);
        }}
        style={[styles.input, input.multiline && styles.tall, round && styles.round, on && styles.on, error ? styles.wrong : null]}
      />
      {below ?? (
        <Txt as="small" style={[styles.line, round && styles.lineRound, error ? styles.fix : null]} accessibilityLiveRegion="polite" accessibilityRole={error ? "alert" : undefined}>
          {error ?? hint ?? " "}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: space.s },
  // The border keeps its width and only changes colour, so the words inside never shift.
  input: { ...type.body, fontSize: 17, lineHeight: undefined, minHeight: 56, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, backgroundColor: "#ffffff", color: color.ink, outlineStyle: "none" as never },
  tall: { minHeight: 144, paddingTop: space.m },
  round: { minHeight: 60, borderRadius: radius.pill, paddingHorizontal: space.xl, backgroundColor: color.sunk, borderColor: color.sunk },
  on: { borderColor: color.ink },
  wrong: { borderColor: color.action },
  lineRound: { paddingHorizontal: space.xl },
  line: { minHeight: 20, marginTop: 6, color: color.inkMuted },
  fix: { color: color.actionPressed },
});
