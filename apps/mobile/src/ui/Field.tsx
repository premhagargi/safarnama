import { useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { color, radius, space, type } from "~/theme/tokens";
import { Say } from "./Say";
import { growth, Txt } from "./Txt";

export interface FieldProps extends Omit<TextInputProps, "style"> {
  label: string;
  /** Says what to fix. Its line opens under the field when there is one. */
  error?: string | null;
  /** What the line says when nothing is wrong. */
  hint?: string;
  /** Takes the line's place, like a suggestion to tap. */
  below?: ReactNode;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  /** A soft, round field, for the one field on a page. Its placeholder says what it is. What's wrong shows above it, so nothing below moves. */
  round?: boolean;
  /** On a round field, something to tap above it. */
  above?: ReactNode;
}

export function Field({ label, error, hint, below, onFocus, onBlur, ref, round = false, above, ...input }: FieldProps) {
  const [on, setOn] = useState(false);
  return (
    <View>
      {round ? (
        above ? (
          <View style={styles.above}>{above}</View>
        ) : (
          <Say text={error} style={styles.said} />
        )
      ) : (
        <Txt as="label" style={styles.label} accessibilityElementsHidden importantForAccessibility="no">
          {label}
        </Txt>
      )}
      <TextInput
        ref={ref}
        accessibilityLabel={error ? `${label}. ${error}` : label}
        placeholderTextColor={color.inkMuted}
        selectionColor={round ? color.ink : color.action}
        cursorColor={round ? color.ink : color.action}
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
      {round ? null : (below ?? <Say text={error ?? hint} tone={error ? "wrong" : "quiet"} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: space.s },
  // The border keeps its width and only changes colour, so the words inside never shift.
  input: { ...type.body, fontSize: 16, lineHeight: undefined, minHeight: 50, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, backgroundColor: "#ffffff", color: color.ink, outlineStyle: "none" as never },
  tall: { minHeight: 112, paddingTop: space.m },
  round: { minHeight: 54, borderRadius: radius.pill, paddingHorizontal: space.xl, backgroundColor: color.sunk, borderColor: color.sunk },
  on: { borderColor: color.ink },
  wrong: { borderColor: color.action },
  above: { paddingBottom: 6, paddingHorizontal: space.xl },
  said: { paddingTop: 0, paddingBottom: 8, paddingHorizontal: space.gutter },
});
