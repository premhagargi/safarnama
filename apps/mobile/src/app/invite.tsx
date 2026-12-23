import * as Crypto from "expo-crypto";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { realName } from "~/features/account/profile";
import { isPhone } from "~/features/book/rules";
import { invitedStore } from "~/features/club/invited";
import { api, explain } from "~/lib/api";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { useCity } from "~/lib/prefs";
import { useGuest } from "~/lib/session";
import { POLICY_VERSION } from "~/lib/site";
import { splitName } from "~/lib/trips";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { Field } from "~/ui/Field";
import { Pills } from "~/ui/Pills";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Txt } from "~/ui/Txt";

export default function InviteScreen() {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Ask for an invitation" locked={busy}>
      <Invite busy={busy} onBusy={setBusy} />
    </Sheet>
  );
}

function Invite({ busy, onBusy }: { busy: boolean; onBusy: (on: boolean) => void }) {
  const { close } = useSheet();
  const guest = useGuest();
  const city = useCity();
  const { data } = useCatalogue();
  const [name, setName] = useState(guest ? (realName(guest.name, guest.email) ?? "") : "");
  const [phone, setPhone] = useState(guest?.phone ?? "");
  const [where, setWhere] = useState("");
  const [consent, setConsent] = useState(false);
  const [wrong, setWrong] = useState<{ field: string; text: string } | null>(null);
  const [key] = useState(() => Crypto.randomUUID());
  const places = [...new Set((data?.trips ?? []).map((t) => splitName(t.name).place))].slice(0, 8).map((p) => ({ value: p, label: p }));

  const fail = (field: string, text: string) => {
    haptic.fix();
    setWrong({ field, text });
  };
  const send = async () => {
    if (name.trim().length < 2) return fail("name", "Type your name.");
    if (!isPhone(phone)) return fail("phone", "Add a number we can reach you on.");
    if (!consent) return fail("consent", "Please tick this so we can reply to you.");
    onBusy(true);
    setWrong(null);
    try {
      await api("/api/inquiries", {
        body: { kind: "LEAD", name: name.trim(), phone: phone.trim(), email: guest?.email, payload: { source: "club_invitation", city, ...(where ? { destinationWishlist: where } : {}), consent: POLICY_VERSION } },
        idempotencyKey: `${key}-${name.trim().length}-${phone.replace(/\D/g, "").slice(-4)}-${where.length}`,
      });
      invitedStore.set(true);
      haptic.done();
      close();
    } catch (e) {
      fail("form", explain(e));
    } finally {
      onBusy(false);
    }
  };
  const error = (f: string) => (wrong?.field === f ? wrong.text : null);
  return (
    <View style={styles.body}>
      <Field label="Your name" value={name} onChangeText={(v) => (setName(v), setWrong(null))} error={error("name")} autoComplete="name" autoCapitalize="words" maxLength={80} editable={!busy} />
      <Field label="Mobile number" value={phone} onChangeText={(v) => (setPhone(v), setWrong(null))} error={error("phone")} placeholder="98765 43210" keyboardType="phone-pad" inputMode="tel" autoComplete="tel" maxLength={20} editable={!busy} />
      {places.length > 0 ? <Pills label="Where would you go first?" options={places} value={where} onChange={setWhere} /> : null}
      <View>
        <Check on={consent} onChange={(v) => (setConsent(v), setWrong(null))} label="One X Destiny may use these details to reply to me about this" wrong={error("consent") !== null}>
          <Txt as="small">One X Destiny may use these details to reply to me about this.</Txt>
        </Check>
        <Txt as="small" accessibilityLiveRegion="assertive" style={styles.wrong}>
          {error("consent") ?? error("form") ?? " "}
        </Txt>
      </View>
      <Button label="Send" busyLabel="Sending it" busy={busy} onPress={() => void send()} />
    </View>
  );
}

const styles = StyleSheet.create({ body: { paddingHorizontal: space.gutter, gap: space.m }, wrong: { color: color.actionPressed, minHeight: 20 } });
