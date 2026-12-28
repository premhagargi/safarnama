import * as Clipboard from "expo-clipboard";
import { useEffect, useRef } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from "react-native-reanimated";
import { haptic } from "~/lib/haptics";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";
import { readyArt } from "../window/art";
import { CodeBoxes, type CodeBoxesRef } from "./CodeBoxes";
import { openMail } from "./mailApp";
import { TALL, useRhythm } from "./rhythm";
import { useNow, type SignIn } from "./useSignIn";
import { codeIn, countdown, GOOD_FOR, LOOK_IN_SPAM_AFTER, RESEND_AFTER } from "./words";

/** The code is in the mail. The two things people do next, open it and paste, are one tap each. */
export function CodeStep({ flow, typing }: { flow: SignIn; /** The keyboard was up when the email was sent, so keep it up. */ typing: boolean }) {
  const { waiting, trouble, busy, step, code } = flow;
  const boxes = useRef<CodeBoxesRef>(null);
  const now = useNow(step === "code");
  const age = waiting ? Math.max(0, now - waiting.sentAt) : 0;
  const old = age >= GOOD_FOR;
  const over = old || trouble?.next === "renew";
  const right = step === "done";

  useEffect(readyArt, []);
  useEffect(() => {
    if (typing) boxes.current?.focus();
  }, [typing]);

  const paste = async () => {
    const found = codeIn(await Clipboard.getStringAsync().catch(() => ""));
    if (!found) {
      haptic.fix();
      flow.nothingCopied();
      return;
    }
    Keyboard.dismiss();
    flow.setCode(found);
  };

  const line = right
    ? "That’s the one"
    : busy === "checking"
      ? "Checking your code"
      : busy === "sending"
        ? "Sending a new code"
        : (trouble?.text ?? (old ? "That code was good for 10 minutes. Get a new one." : age > LOOK_IN_SPAM_AFTER ? "Not there yet? Look in spam or Promotions." : "The code works for 10 minutes."));
  const wrong = Boolean(trouble) && !busy;

  const { group, pair } = useRhythm();
  const back = useDerivedValue(() => withTiming(right ? 0.28 : 1, { duration: 220 }), [right]);
  const rest = useAnimatedStyle(() => ({ opacity: back.get() }));
  return (
    <View>
      <Txt tone="soft" style={styles.lead}>
        We sent it to
      </Txt>
      {/* The email they typed, now a pill of its own. Tapping it goes back and changes it. */}
      <View style={[styles.hold, { marginBottom: group }]}>
        <Press onPress={flow.changeEmail} disabled={busy !== null || right} hitSlop={8} accessibilityLabel={`Sent to ${waiting?.email ?? flow.email}. Change the email`} style={styles.to}>
          <Txt as="strong" numberOfLines={1} style={styles.address}>
            {waiting?.email ?? flow.email}
          </Txt>
          <Icon name="edit" size={16} color={color.inkSoft} />
        </Press>
      </View>

      <CodeBoxes ref={boxes} value={code} onChange={flow.setCode} look={right ? "right" : trouble?.next === "retype" && !busy ? "wrong" : "plain"} busy={busy !== null || over} />
      <Txt as={right ? "label" : "small"} accessibilityLiveRegion="polite" accessibilityRole={wrong ? "alert" : undefined} style={[styles.line, { marginTop: pair, marginBottom: group - 4 }, wrong && styles.fix, right && styles.good]}>
        {line}
      </Txt>

      {/* Nothing left to do here once the code is right, so it steps back and the green boxes lead. */}
      <Animated.View style={rest} pointerEvents={right ? "none" : "auto"}>
        {over ? (
          <Button kind="ink" label="Send a new code" busyLabel="Sending a new code" busy={busy === "sending"} onPress={() => void flow.resend()} style={{ minHeight: TALL }} />
        ) : trouble?.next === "again" && code.length === 6 ? (
          <Button kind="ink" label="Try this code again" busyLabel="Checking your code" busy={busy === "checking"} onPress={() => void flow.check()} style={{ minHeight: TALL }} />
        ) : (
          <View style={styles.two}>
            <Button kind="ink" label="Open mail" onPress={() => void openMail(waiting?.email ?? "")} style={styles.half} />
            <Button label="Paste code" kind="quiet" onPress={() => void paste()} disabled={busy !== null || right} style={styles.half} />
          </View>
        )}

        {over ? null : (
          <View style={styles.again}>
            {age < RESEND_AFTER ? (
              <Txt as="small" tone="muted" style={styles.clock}>
                You can ask for another in {countdown(RESEND_AFTER - age)}
              </Txt>
            ) : (
              <Press onPress={() => void flow.resend().then((ok) => ok && toast("A new code is on its way. The old one no longer works."))} disabled={busy !== null || right} style={styles.resend}>
                <Txt as="label" style={styles.under}>
                  Send another code
                </Txt>
              </Press>
            )}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { textAlign: "center", marginTop: 6 },
  hold: { marginTop: 10, alignItems: "center" },
  to: { height: 40, maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: space.s, paddingHorizontal: space.gutter, borderRadius: radius.pill, backgroundColor: color.sunk },
  address: { flexShrink: 1 },
  line: { textAlign: "center", color: color.inkMuted },
  fix: { color: color.actionPressed },
  good: { color: color.ok },
  two: { flexDirection: "row", gap: space.m },
  half: { flex: 1, minHeight: TALL, paddingHorizontal: space.m },
  again: { minHeight: TAP, marginTop: 6, alignItems: "center", justifyContent: "center" },
  resend: { minHeight: TAP, justifyContent: "center", paddingHorizontal: space.l },
  under: { textDecorationLine: "underline" },
  clock: { fontVariant: ["tabular-nums"] },
});
