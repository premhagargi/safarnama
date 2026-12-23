import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { report } from "~/lib/report";
import { color, radius, space } from "~/theme/tokens";
import { Icon, type IconName } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { chooseFile, choosePhoto, drop, PickError, takePhoto, type Picked } from "./files";

const WAYS: { icon: IconName; label: string; says: string; get: () => Promise<Picked | null>; photo: boolean }[] = [
  { icon: "camera", label: "Camera", says: "Take a photo", get: takePhoto, photo: true },
  { icon: "image", label: "Photos", says: "Choose a photo", get: choosePhoto, photo: true },
  { icon: "document", label: "Files", says: "Choose a file", get: chooseFile, photo: false },
];

/** One picture or file. What was picked is shown in the same space, so nothing below it moves. */
export function PhotoPick({ label, hint, file, onPick, error, photoOnly = false, disabled = false }: { label: string; hint: string; file: Picked | null; onPick: (f: Picked | null) => void; error?: string | null; photoOnly?: boolean; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const pick = async (get: () => Promise<Picked | null>) => {
    if (busy) return;
    setTrouble(null);
    setBusy(true);
    try {
      const next = await get();
      if (!next) return;
      drop(file?.uri);
      haptic.tick();
      onPick(next);
    } catch (e) {
      if (!(e instanceof PickError)) report(e, { where: "documents.pick" });
      setTrouble(e instanceof PickError ? e.message : "We couldn’t open that one. Try another photo.");
      haptic.fix();
    } finally {
      setBusy(false);
    }
  };
  const wrong = trouble ?? error;
  return (
    <View>
      <Txt as="label" style={styles.label}>
        {label}
      </Txt>
      <View style={[styles.box, wrong ? styles.wrong : null]}>
        {file ? (
          <View style={styles.picked}>
            {file.mime.startsWith("image/") ? (
              <Image source={{ uri: file.uri }} style={styles.thumb} contentFit="cover" cachePolicy="none" accessibilityLabel="The photo you picked" />
            ) : (
              <View style={[styles.thumb, styles.pdf]}>
                <Icon name="document" size={30} color={color.inkSoft} />
              </View>
            )}
            <View style={styles.fill}>
              <Txt as="strong" numberOfLines={1}>
                {file.mime.startsWith("image/") ? "Photo added" : file.name}
              </Txt>
              <Txt as="small" tone="muted">
                Check that every corner and letter is clear.
              </Txt>
            </View>
            <Press
              onPress={() => {
                drop(file.uri);
                onPick(null);
              }}
              disabled={disabled}
              accessibilityLabel="Remove it and pick another"
              style={styles.change}
            >
              <Txt as="label" tone="action">
                Change
              </Txt>
            </Press>
          </View>
        ) : (
          <View style={styles.ways}>
            {WAYS.filter((w) => w.photo || !photoOnly).map((w) => (
              <Press key={w.label} onPress={() => void pick(w.get)} disabled={busy || disabled} faded={busy} accessibilityLabel={w.says} style={styles.way}>
                <Icon name={w.icon} size={24} color={color.inkSoft} />
                <Txt as="smallStrong" style={styles.center}>
                  {w.label}
                </Txt>
              </Press>
            ))}
          </View>
        )}
      </View>
      <Txt as="small" tone="muted" accessibilityLiveRegion="polite" style={[styles.line, wrong ? styles.fix : null]}>
        {wrong ?? hint}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: space.s },
  box: { height: 108, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, backgroundColor: "#ffffff", overflow: "hidden" },
  wrong: { borderColor: color.action },
  ways: { flex: 1, flexDirection: "row" },
  way: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.s, padding: space.s },
  center: { textAlign: "center" },
  picked: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.m, padding: space.m },
  thumb: { width: 84, height: 80, borderRadius: 10, backgroundColor: color.sunk },
  pdf: { alignItems: "center", justifyContent: "center" },
  fill: { flex: 1 },
  change: { minHeight: 44, justifyContent: "center", paddingLeft: space.s },
  line: { minHeight: 20, marginTop: 6 },
  fix: { color: color.actionPressed },
});
