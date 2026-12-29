import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { color, space } from "~/theme/tokens";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Slide, Turn } from "./Slide";
import { Txt } from "./Txt";

/** A line that opens. What's inside is measured once, then slides open under it. */
export function Fold({ title, note, startOpen = false, plus = false, children }: { title: string; note?: string; startOpen?: boolean; /** A plus that turns into a cross, as on the site’s questions. */ plus?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <View style={styles.fold}>
      <Press onPress={() => setOpen(!open)} give={0.99} accessibilityState={{ expanded: open }} accessibilityLabel={note ? `${note}. ${title}` : title} style={styles.line}>
        <View style={styles.words}>
          {note ? (
            <Txt as="small" tone="muted">
              {note}
            </Txt>
          ) : null}
          <Txt as="strong">{title}</Txt>
        </View>
        <Turn open={open} by={plus ? 135 : 180}>
          <Icon name={plus ? "plus" : "chevronDown"} size={20} color={plus ? color.action : color.inkMuted} />
        </Turn>
      </Press>
      <Slide open={open} style={styles.content}>
        {children}
      </Slide>
    </View>
  );
}

const styles = StyleSheet.create({
  fold: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  line: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 52, paddingVertical: space.m },
  words: { flex: 1 },
  content: { paddingBottom: space.l },
});
