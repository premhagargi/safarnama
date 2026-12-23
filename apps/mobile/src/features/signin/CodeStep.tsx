import * as Clipboard from "expo-clipboard";
import { useEffect, useRef } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { color, space, TAP } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";
import { CodeBoxes, type CodeBoxesRef } from "./CodeBoxes";
import { openMail } from "./mailApp";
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
    ? "That’s it. You’re in."
    : busy === "checking"
      ? "Checking your code"
      : busy === "sending"
        ? "Sending a new code"
        : (trouble?.text ?? (old ? "That code was good for 10 minutes. Get a new one." : age > LOOK_IN_SPAM_AFTER ? "Not there yet? Look in spam or Promotions." : "The code works for 10 minutes."));
  const wrong = Boolean(trouble) && !busy;

  return (
    <View>
      <View style={styles.to}>
        <Txt tone="muted" style={styles.address}>
          We sent it to{" "}
          <Txt as="strong" tone="ink">
            {waiting?.email ?? flow.email}
          </Txt>
        </Txt>
        {right ? null : (
          <Press onPress={flow.changeEmail} disabled={busy !== null} hitSlop={8} accessibilityLabel="Change the email" style={styles.change}>
            <Txt as="label" tone="action">
              Change
            </Txt>
          </Press>
        )}
      </View>

      <CodeBoxes ref={boxes} value={code} onChange={flow.setCode} look={right ? "right" : trouble?.next === "retype" && !busy ? "wrong" : "plain"} busy={busy !== null || over} />
      <View style={styles.status}>
        {right ? <Icon name="check" size={20} color={color.ok} stroke={2.4} /> : null}
        <Txt as="small" accessibilityLiveRegion="polite" accessibilityRole={wrong ? "alert" : undefined} style={[styles.line, wrong && styles.fix, right && styles.good]}>
          {line}
        </Txt>
      </View>

      {over && !right ? (
        <Button label="Send a new code" busyLabel="Sending a new code" busy={busy === "sending"} onPress={() => void flow.resend()} />
      ) : trouble?.next === "again" && code.length === 6 ? (
        <Button label="Try this code again" busyLabel="Checking your code" busy={busy === "checking"} onPress={() => void flow.check()} />
      ) : (
        <View style={styles.two}>
          <Button label="Open mail" onPress={() => void openMail(waiting?.email ?? "")} disabled={right} style={styles.half} />
          <Button label="Paste code" kind="quiet" onPress={() => void paste()} disabled={busy !== null || right} style={styles.half} />
        </View>
      )}

      <View style={styles.again}>
        {over || right ? null : age < RESEND_AFTER ? (
          <Txt as="small" tone="muted" style={styles.clock}>
            You can ask for another in {countdown(RESEND_AFTER - age)}
          </Txt>
        ) : (
          <Press onPress={() => void flow.resend().then((ok) => ok && toast("A new code is on its way. The old one no longer works."))} disabled={busy !== null} style={styles.resend}>
            <Txt as="label" tone="action">
              Send another code
            </Txt>
          </Press>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  to: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space.m, marginBottom: space.l },
  address: { flex: 1 },
  change: { minHeight: 24, justifyContent: "center" },
  status: { flexDirection: "row", gap: space.s, minHeight: 44, marginTop: space.m, marginBottom: space.xs },
  line: { flexShrink: 1, color: color.inkMuted },
  fix: { color: color.actionPressed },
  good: { color: color.ok },
  two: { flexDirection: "row", gap: space.m },
  half: { flex: 1, paddingHorizontal: space.m },
  again: { minHeight: TAP, marginTop: space.s, alignItems: "center", justifyContent: "center" },
  resend: { minHeight: TAP, justifyContent: "center", paddingHorizontal: space.l },
  clock: { fontVariant: ["tabular-nums"] },
});
