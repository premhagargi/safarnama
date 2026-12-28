import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTrip } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { NOTE_MOST, noteStore } from "~/lib/saved";
import { setNote } from "~/lib/savedSync";
import { splitName } from "~/lib/trips";
import { space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Sheet, useSheet } from "~/ui/Sheet";

/** A line to themselves on a trip they kept: who to ask, which dates, what to check. */
export default function NoteScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const trip = useTrip(slug);
  return (
    <Sheet title={trip ? `Your note on ${splitName(trip.name).place}` : "Your note"}>
      <Write slug={slug} />
    </Sheet>
  );
}

function Write({ slug }: { slug: string }) {
  const { close } = useSheet();
  const before = noteStore.useValue()[slug] ?? "";
  const [text, setText] = useState(before);
  const save = (note: string) => {
    haptic.tick();
    if (note !== before) setNote(slug, note);
    close();
  };
  const left = NOTE_MOST - text.length;
  return (
    <View style={styles.body}>
      <Field label="Only you see this" value={text} onChangeText={setText} hint={left <= 40 ? `${left} letters left` : undefined} placeholder="Ask Rohan about the March dates" multiline numberOfLines={3} maxLength={NOTE_MOST} textAlignVertical="top" autoFocus />
      <View style={styles.two}>
        {before ? <Button label="Remove" kind="quiet" onPress={() => save("")} style={styles.fill} /> : null}
        <Button label="Save" onPress={() => save(text)} disabled={text.trim() === before} style={styles.fill} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ body: { paddingHorizontal: space.gutter, gap: space.l }, two: { flexDirection: "row", gap: space.s }, fill: { flex: 1 } });
