import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { VisaRule } from "@/lib/visas/rules";
import { haptic } from "~/lib/haptics";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { Page } from "~/ui/Page";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";
import { drop, type Picked } from "./files";
import { PhotoPick } from "./PhotoPick";
import { useSend, type Wrong } from "./send";

/** Where we apply, a photo of the traveller. Where they apply, the approved visa. */
export function VisaForm({ booking, index, name, rule, onBack }: { booking: string; index: number; name: string; rule: VisaRule; onBack: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const country = rule.country === "United Arab Emirates" ? "UAE" : rule.country;
  const team = rule.route === "TEAM";
  const first = name.split(" ")[0];
  const { send, busy } = useSend(() => {
    toast(`${first ? `${first}’s ` : "The "}${team ? "visa photo" : `${country} visa`} is in. We’re checking it.`);
    onBack();
  });
  const [file, setFile] = useState<Picked | null>(null);
  const [consent, setConsent] = useState(false);
  const [wrong, setWrong] = useState<Wrong>(null);
  const photo = useRef<string | undefined>(undefined);
  useEffect(() => {
    photo.current = file?.uri;
  }, [file]);
  useEffect(() => () => drop(photo.current), []);

  const point = (next: Wrong) => {
    if (next) haptic.fix();
    setWrong(next);
  };
  const submit = async () => {
    if (!file) return point({ field: "file", text: team ? "Add a photo." : "Add the approved visa." });
    if (!consent) return point({ field: "consent", text: "Please tick this so we can keep it." });
    point(await send(`/api/documents/${encodeURIComponent(booking)}/visa`, { traveller: String(index), consent: "yes" }, file));
  };
  const error = (id: string) => (wrong?.field === id ? wrong.text : null);

  return (
    <Page title={`${first ? `${first}’s ` : ""}${team ? "visa photo" : "visa"}`} onBack={() => !busy && onBack()}>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}>
        <Txt tone="soft">
          {team
            ? `We apply for the ${country} visa. For that we need a photo from the last 6 months: plain white background, face straight on, no glasses or cap.`
            : `Send us the approved ${country} visa and we’ll check that it matches the passport and your dates.`}
        </Txt>
        <PhotoPick label={team ? "The photo" : "The approved visa"} hint={team ? "JPG or PNG. Big photos are made smaller for you." : "The PDF from their email, or a clear photo of it."} file={file} onPick={(f) => (setFile(f), setWrong(null))} error={error("file")} photoOnly={team} disabled={busy} />
        <View>
          <Check on={consent} onChange={(v) => (setConsent(v), setWrong(null))} label="One X Destiny may keep this for the visa" wrong={error("consent") !== null}>
            <Txt as="small">
              One X Destiny may keep this to {team ? "apply for the visa through its accredited partner" : "check the visa"} for this trip. It’s deleted 30 days after you’re back. For anyone under 18, I’m their parent or guardian, or have that person’s permission.
            </Txt>
          </Check>
          <Txt as="small" accessibilityLiveRegion="assertive" style={styles.wrong}>
            {error("consent") ?? error("form") ?? " "}
          </Txt>
        </View>
        <Button label={team ? "Send the photo" : "Send the visa"} busyLabel="Sending it safely" busy={busy} onPress={() => void submit()} />
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.gutter, gap: space.l },
  wrong: { color: color.actionPressed, minHeight: 20 },
});
