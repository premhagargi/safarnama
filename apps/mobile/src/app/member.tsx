import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { isPhone } from "~/features/book/rules";
import { api, explain } from "~/lib/api";
import { copyText } from "~/lib/copy";
import { haptic } from "~/lib/haptics";
import { useGuest } from "~/lib/session";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Field } from "~/ui/Field";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Say } from "~/ui/Say";
import { Sheet } from "~/ui/Sheet";
import { Txt } from "~/ui/Txt";

type Answer = { found: false } | { found: true; firstName: string; tier: string; memberNumber: string; statusLabel: string };

/** Finds a membership by the number someone booked with, as on the site's Club page. */
export default function MemberScreen() {
  return (
    <Sheet title="Find your membership">
      <Find />
    </Sheet>
  );
}

function Find() {
  const guest = useGuest();
  const [phone, setPhone] = useState(guest?.phone ?? "");
  const [wrong, setWrong] = useState<string | null>(null);
  const look = useMutation({
    mutationFn: () => api<Answer>("/api/club/status", { body: { phone: phone.trim() }, anonymous: true, bare: true }),
    onSuccess: (a) => (a.found ? haptic.done() : haptic.tick()),
    onError: () => haptic.fix(),
  });
  const go = () => {
    if (!isPhone(phone)) {
      haptic.fix();
      return setWrong(phone.trim() ? "That number doesn’t look right. Check it once." : "Add the number you booked with.");
    }
    look.mutate();
  };
  const a = look.data;
  return (
    <View style={styles.body}>
      <Field label="Mobile number you booked with" value={phone} onChangeText={(v) => (setPhone(v), setWrong(null), look.reset())} error={wrong} placeholder="98765 43210" keyboardType="phone-pad" inputMode="tel" autoComplete="tel" maxLength={20} editable={!look.isPending} onSubmitEditing={go} />
      {a?.found ? (
        <Animated.View entering={FadeInDown.duration(260)} accessibilityLiveRegion="polite" style={styles.card}>
          <Txt as="title">{`You’re in, ${a.firstName}.`}</Txt>
          <Txt tone="soft">{a.tier}</Txt>
          <Press onPress={() => copyText(a.memberNumber, "Member number")} hitSlop={8} accessibilityLabel={`Member number ${a.memberNumber}. Copy it`} style={styles.number}>
            <Txt as="label">{a.memberNumber}</Txt>
            <Icon name="copy" size={16} color={color.inkSoft} />
          </Press>
        </Animated.View>
      ) : (
        <View>
          <Button label="Find it" busyLabel="Looking" busy={look.isPending} onPress={go} />
          <Say text={look.error ? explain(look.error) : a ? "No membership under this number yet. Try another one you may have booked with, or finish one trip with us." : null} tone={look.error ? "wrong" : "quiet"} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, gap: space.l },
  card: { padding: space.gutter, borderRadius: radius.panel, backgroundColor: color.honey, gap: space.xs },
  number: { flexDirection: "row", alignItems: "center", gap: space.s, minHeight: 40 },
});
