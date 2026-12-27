import { useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { checkDetails, DOC_TYPES, type DocType } from "@/lib/documents/rules";
import { fullNameOf } from "@/lib/passports/rules";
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
import { useSavedPassports, type SavedPassport } from "./data";
import { drop, type Picked } from "./files";
import { PhotoPick } from "./PhotoPick";
import { Scanner, scannerTheme } from "./scanner";
import { useSend, type Wrong } from "./send";

const TYPES = [...DOC_TYPES].sort((a) => (a.value === "PASSPORT" ? 1 : -1));

/** A passport or an ID: scan it, fill it from a saved one, or type it. All of them end in the same check and the same send. */
export function IdForm({ booking, index, name, passportOnly, tripEnds, onBack }: { booking: string; index: number; name: string; passportOnly: boolean; tripEnds: string; onBack: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const first = name.split(" ")[0];
  const { send, busy } = useSend(() => {
    toast(`${first ? `${first}’s ${passportOnly ? "passport" : "ID"}` : "It"} is in. We’re checking it.`);
    onBack();
  });
  const { fontScale } = useWindowDimensions();
  const [type, setType] = useState<DocType>(passportOnly ? "PASSPORT" : "VOTER_ID");
  const [fullName, setFullName] = useState(name);
  const [number, setNumber] = useState("");
  const [nationality, setNationality] = useState("Indian");
  const [dob, setDob] = useState("");
  const [expiry, setExpiry] = useState("");
  const [file, setFile] = useState<Picked | null>(null);
  const [consent, setConsent] = useState(false);
  const [saved, setSaved] = useState<SavedPassport | null>(null);
  const [wrong, setWrong] = useState<Wrong>(null);
  const [scanning, setScanning] = useState(false);
  const { scroll, mark, keep, show } = usePlaces();
  const passport = type === "PASSPORT";
  const passports = useSavedPassports();
  const ready = (passports.data ?? []).filter((p) => p.passport && p.passport.status !== "EXPIRED");

  // Whatever way they leave, the app's own copy of the photo goes.
  const photo = useRef<string | undefined>(undefined);
  useEffect(() => {
    photo.current = file?.uri;
  }, [file]);
  useEffect(() => () => drop(photo.current), []);

  const error = (id: string) => (wrong?.field === id ? wrong.text : null);
  const set = (id: string, put: (v: string) => void) => (v: string) => {
    put(v);
    if (wrong && (wrong.field === id || wrong.field === "form")) setWrong(null);
  };
  const point = (next: Wrong) => {
    if (!next) return;
    haptic.fix();
    setWrong(next);
    show(next.field, next.field === "expiry" ? "dob" : next.field);
  };

  const fill = (p: SavedPassport) => {
    if (!p.passport) return;
    haptic.tick();
    setSaved(p);
    setType("PASSPORT");
    setFullName(fullNameOf(p.passport));
    setNationality(p.passport.nationality);
    setDob(fromIso(p.passport.dob));
    setExpiry(fromIso(p.passport.expiresOn));
    setNumber("");
    setWrong(null);
  };

  const submit = async () => {
    const usesSaved = saved !== null && number.trim() === "";
    const fields = { docType: type, fullName, number, nationality: passport ? nationality : "", dob: toIso(dob), expiry: toIso(expiry) };
    if (expiry && !fields.expiry) return point({ field: "expiry", text: "Check the date, like 24/12/2031." });
    // With a saved passport the site adds the number itself; the rest is checked with a stand-in.
    const checked = checkDetails(usesSaved ? { ...fields, number: "A0000000" } : fields, { passportOnly, end: tripEnds, today: indiaToday() });
    if (!checked.ok) return point({ field: checked.field, text: checked.message });
    if (!file) return point({ field: "file", text: "Add a photo or scan of it." });
    if (!consent) return point({ field: "consent", text: "Please tick this so we can keep it." });
    point(await send(`/api/documents/${encodeURIComponent(booking)}`, { ...fields, traveller: String(index), consent: "yes", ...(usesSaved ? { savedPassport: saved.id } : {}) }, file));
  };

  const openScanner = () => {
    if (!consent) return point({ field: "consent", text: "Please tick this first, so we can keep it." });
    setScanning(true);
  };

  if (scanning && Scanner)
    return (
      <Scanner
        traveller={first}
        today={indiaToday()}
        tripEnds={tripEnds}
        bookedName={name}
        theme={scannerTheme}
        onSave={async (d, scan) => {
          if (!scan) {
            toast("The scan has no photo of the page. Scan it again, or type it in and add a photo.");
            throw new Error("no photo");
          }
          const next = await send(
            `/api/documents/${encodeURIComponent(booking)}`,
            { docType: "PASSPORT", fullName: fullNameOf(d), number: d.number, nationality: d.nationality, dob: d.dob, expiry: d.expiresOn, traveller: String(index), consent: "yes" },
            { uri: scan.uri, name: "passport.jpg", mime: "image/jpeg" }
          );
          if (next) {
            // The scanner only says it didn't save. This says why.
            toast(next.text);
            throw new Error(next.text);
          }
        }}
        onType={() => setScanning(false)}
        onUpload={() => setScanning(false)}
        onClose={() => setScanning(false)}
      />
    );

  // Asked first where the camera is offered, since scanning sends it straight on. Otherwise just before sending.
  const keepIt = (
    <View onLayout={(e) => mark("consent", e)}>
      <Check on={consent} onChange={(v) => (setConsent(v), wrong?.field === "consent" && setWrong(null))} label="One X Destiny may keep this to arrange my trip" wrong={error("consent") !== null}>
        <Txt as="small">One X Destiny may keep this to arrange my trip. For anyone under 18, I’m their parent or guardian, or have that person’s permission.</Txt>
      </Check>
      <Txt as="small" accessibilityLiveRegion="polite" style={styles.wrong}>
        {error("consent") ?? " "}
      </Txt>
    </View>
  );

  return (
    <Page title={first ? `${first}’s ${passportOnly ? "passport" : "ID"}` : passportOnly ? "Passport" : "ID"} onBack={() => !busy && onBack()}>
      <KeyboardAwareScrollView ref={scroll} bottomOffset={space.xl} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}>
        {passport && Scanner ? keepIt : null}
        {passport && Scanner ? (
          <Press onPress={openScanner} accessibilityLabel="Scan the passport with your camera. It reads the details for you." style={styles.scan}>
            <Icon name="passport" size={28} color={color.ink} />
            <View style={styles.fill}>
              <Txt as="strong">Scan it</Txt>
              <Txt as="small" tone="soft">
                The camera reads the details, on this phone.
              </Txt>
            </View>
            <Icon name="chevronRight" size={18} color={color.inkMuted} />
          </Press>
        ) : null}

        {ready.length > 0 && (passport || !passportOnly) ? (
          <View style={styles.saved}>
            <Txt as="label">Fill from a saved passport</Txt>
            <View style={styles.chips}>
              {ready.map((p) => (
                <Press key={p.id} onPress={() => fill(p)} accessibilityState={{ selected: saved?.id === p.id }} accessibilityLabel={`${p.fullName}, ending ${p.passport?.last4}`} style={[styles.chip, saved?.id === p.id && styles.chipOn]}>
                  <Txt as="smallStrong" tone={saved?.id === p.id ? "cream" : "ink"}>
                    {p.fullName.split(" ")[0]}, ending {p.passport?.last4}
                  </Txt>
                </Press>
              ))}
            </View>
          </View>
        ) : null}

        {passportOnly ? null : (
          <Pills
            label="Which one"
            options={TYPES}
            value={type}
            onChange={(v) => {
              setType(v);
              setSaved(null);
              setWrong(null);
            }}
          />
        )}
        <View onLayout={(e) => mark("fullName", e)}>
          <Field ref={(n) => keep("fullName", n)} label="Name, as printed on it" value={fullName} onChangeText={set("fullName", setFullName)} error={error("fullName")} autoCapitalize="words" autoComplete="off" maxLength={120} editable={!busy} />
        </View>
        <View onLayout={(e) => mark("number", e)}>
          <Field ref={(n) => keep("number", n)} label={passport ? "Passport number" : "Number on it"} value={number} onChangeText={set("number", setNumber)} error={error("number")} placeholder={saved?.passport ? `The saved one, ending ${saved.passport.last4}` : passport ? "K1234567" : undefined} autoCapitalize="characters" autoComplete="off" autoCorrect={false} spellCheck={false} maxLength={24} editable={!busy} />
        </View>
        {passport ? (
          <View onLayout={(e) => mark("nationality", e)}>
            <Field ref={(n) => keep("nationality", n)} label="Nationality" value={nationality} onChangeText={set("nationality", setNationality)} error={error("nationality")} autoCapitalize="words" autoComplete="off" maxLength={60} editable={!busy} />
          </View>
        ) : null}
        <View onLayout={(e) => mark("dob", e)}>
         <View style={[styles.two, fontScale > 1.15 && styles.tall]}>
          <View style={styles.fill}>
            <DateField ref={(n) => keep("dob", n)} label="Date of birth" value={dob} onChangeText={set("dob", setDob)} error={error("dob")} below={<></>} editable={!busy} />
          </View>
          <View style={styles.fill}>
            <DateField ref={(n) => keep("expiry", n)} label="Expires on" value={expiry} onChangeText={set("expiry", setExpiry)} error={error("expiry")} below={<></>} editable={!busy} />
          </View>
        </View>
        <Txt as="small" tone="muted" accessibilityLiveRegion="polite" style={[styles.dates, error("dob") ?? error("expiry") ? styles.fix : null]}>
          {error("dob") ?? error("expiry") ?? (passport ? " " : "Leave the expiry empty if it has none.")}
        </Txt>
        </View>
        <View onLayout={(e) => mark("file", e)}>
          <PhotoPick label={passport ? "The page with the picture on it" : "A photo of it"} hint="JPG, PNG or PDF. Big photos are made smaller for you." file={file} onPick={(f) => (setFile(f), wrong?.field === "file" && setWrong(null))} error={error("file")} disabled={busy} />
        </View>
        {passport && Scanner ? null : keepIt}
        <Txt as="small" accessibilityLiveRegion="assertive" style={[styles.wrong, styles.last]}>
          {error("form") ?? " "}
        </Txt>
        <Button label="Send it safely" busyLabel="Sending it safely" busy={busy} onPress={() => void submit()} />
      </KeyboardAwareScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.m, gap: space.m },
  scan: { flexDirection: "row", alignItems: "center", gap: space.l, padding: space.l, minHeight: 80, borderRadius: radius.panel, backgroundColor: color.sky },
  fill: { flex: 1 },
  saved: { gap: space.s, marginBottom: space.m },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  chip: { minHeight: 48, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.sunk, justifyContent: "center" },
  chipOn: { backgroundColor: color.ink },
  two: { flexDirection: "row", gap: space.m }, tall: { flexDirection: "column", gap: 0 },
  wrong: { color: color.actionPressed, minHeight: 20, marginLeft: 36 },
  last: { marginLeft: 0 },
  dates: { minHeight: 20, marginTop: 6 },
  fix: { color: color.actionPressed },
});
