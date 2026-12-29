import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { ProofBody } from "~/features/account/ProofBody";
import { GSTIN, saveProfile, useProfile } from "~/features/account/profile";
import { saveText } from "~/features/account/saveText";
import { useProof } from "~/features/account/useProof";
import { api, explain } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { leaveAccount } from "~/lib/leave";
import { space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Ghost, Trouble } from "~/ui/States";
import { toast } from "~/ui/toast";

type Key = "name" | "companyName" | "gstin";
const FIELDS: Record<Key, { title: string; label: string; hint?: string; placeholder?: string; wrong: (v: string) => string | null; saved: string; gone?: string }> = {
  name: { title: "Your name", label: "Full name, as on your ID", wrong: (v) => (v.length < 2 ? "Type your full name." : null), saved: "Your name is saved" },
  companyName: { title: "Company for invoices", label: "Company name", hint: "Leave it empty to take it off.", wrong: () => null, saved: "Company saved for your invoices", gone: "Company taken off your invoices" },
  gstin: { title: "GSTIN", label: "GSTIN", hint: "15 characters. Leave it empty to take it off.", placeholder: "29AAAAA0000A1Z5", wrong: (v) => (v && !GSTIN.test(v) ? "That isn’t a GSTIN. It has 15 characters, like 29AAAAA0000A1Z5." : null), saved: "GSTIN saved for your invoices", gone: "GSTIN taken off your invoices" },
};

export default function EditScreen() {
  const { field } = useLocalSearchParams<{ field: string }>();
  const [busy, setBusy] = useState(false);
  const profile = useProfile();
  if (field === "delete" || field === "download")
    return (
      <Sheet title={field === "delete" ? "Delete your account?" : "Get a copy of your data"} locked={busy}>
        {field === "delete" ? <Delete onBusy={setBusy} /> : <Download />}
      </Sheet>
    );
  const key: Key = field === "companyName" || field === "gstin" ? field : "name";
  return (
    <Sheet title={FIELDS[key].title} locked={busy}>
      {profile.data ? (
        <Edit field={key} now={profile.data[key] ?? ""} busy={busy} onBusy={setBusy} />
      ) : profile.isError ? (
        <Trouble title="We couldn’t load what’s there now." text={explain(profile.error)} onRetry={() => void profile.refetch()} busy={profile.isFetching} />
      ) : (
        <View style={styles.body} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
          <Ghost style={{ height: 84, borderRadius: 16 }} />
          <Ghost style={{ height: 54, borderRadius: 27 }} />
        </View>
      )}
    </Sheet>
  );
}

function Edit({ field, now, busy, onBusy }: { field: Key; /** What is saved. Saving never happens over something we couldn’t read. */ now: string; busy: boolean; onBusy: (on: boolean) => void }) {
  const { close } = useSheet();
  const about = FIELDS[field];
  const [text, setText] = useState(now);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const value = field === "gstin" ? text.replace(/\s/g, "").toUpperCase() : text.trim().replace(/\s+/g, " ");
    const wrong = about.wrong(value);
    if (wrong) {
      haptic.fix();
      return setError(wrong);
    }
    onBusy(true);
    try {
      await saveProfile({ [field]: field === "gstin" ? value : value || null });
      haptic.done();
      const said = value ? about.saved : (about.gone ?? about.saved);
      close(() => toast(said));
    } catch (e) {
      haptic.fix();
      setError(explain(e));
    } finally {
      onBusy(false);
    }
  };
  return (
    <View style={styles.body}>
      <Field label={about.label} hint={about.hint} placeholder={about.placeholder} value={text} onChangeText={(v) => (setText(v), setError(null))} error={error} autoFocus={Platform.OS !== "web"} autoCapitalize={field === "gstin" ? "characters" : "words"} autoCorrect={false} autoComplete={field === "name" ? "name" : "off"} maxLength={field === "gstin" ? 18 : 80} returnKeyType="done" onSubmitEditing={() => void save()} editable={!busy} />
      <Button label="Save" busyLabel="Saving" busy={busy} onPress={() => void save()} />
    </View>
  );
}

function Delete({ onBusy }: { onBusy: (on: boolean) => void }) {
  const { close } = useSheet();
  const proof = useProof(async (body) => {
    onBusy(true);
    try {
      await api("/api/user/data", { method: "DELETE", body, timeoutMs: 60_000 });
      await leaveAccount();
      haptic.done();
      close(() => toast("Your account is deleted."));
    } finally {
      onBusy(false);
    }
  });
  return <ProofBody proof={proof} working="Deleting your account" text="Your profile, saved people, passports, messages and reviews go for good. Booking and payment records stay for 8 years, because tax law asks for it." />;
}

function Download() {
  const { close } = useSheet();
  const proof = useProof(async (body) => {
    const data = await api("/api/user/data", { body, timeoutMs: 60_000 });
    haptic.done();
    const name = `one-x-destiny-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    // The sheet closes first: the folder picker and the iPhone sheet are the phone's own screens.
    close(() =>
      void saveText(name, "application/json", JSON.stringify(data, null, 2))
        .then((how) => {
          if (how === "saved") toast("Saved your copy to the folder you chose.");
          else if (how === "cancelled") toast("Not saved. Ask for your copy again whenever you like.");
        })
        .catch(() => toast("Your copy is ready, but it couldn’t be saved. Please try again."))
    );
  });
  return <ProofBody proof={proof} working="Putting your copy together" text="One file with your profile, bookings, questions, messages and reviews. You choose where it goes." />;
}

const styles = StyleSheet.create({ body: { paddingHorizontal: space.gutter, gap: space.m } });
